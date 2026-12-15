#!/usr/bin/env node
// aidos.js: the user's privacy guardian for AI agents, as an MCP proxy.
//
//   [your agent, e.g. Claude Desktop] ──► [Aidos] ──► [the real MCP server / another agent]
//
// The agent starts Aidos instead of the real server. Aidos starts the real server itself
// and passes every message through, except tool calls: those are checked first. Personal data
// leaves only if the purpose needs it, or if you said yes. No answer means no.
//
// Usage: node src/aidos.js <config.json>      (see demo/*.config.json)
// Protocol: JSON-RPC 2.0, one message per line on stdin/stdout. Logs go to stderr only.

import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import readline from "node:readline";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { detect, mask } from "./detect.js";
import { decide, apply, loadProfile, loadRules, saveRule } from "./policy.js";
import { createHistory } from "./history.js";
import { erasureRequest } from "./erasure.js";
import { startDashboard } from "./dashboard.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DATA = process.env.AIDOS_DATA || path.join(ROOT, "data");
const log = (...a) => console.error("[aidos]", ...a);

const configPath = path.resolve(process.argv[2] || process.env.AIDOS_CONFIG || path.join(ROOT, "aidos.config.json"));
const config = JSON.parse(fs.readFileSync(configPath, "utf8"));
const recipient = config.recipient || {};
const ASK_SECONDS = Number(process.env.AIDOS_ASK_TIMEOUT || config.askTimeoutSeconds || 60);
const RULES = path.join(DATA, "rules.json");
const history = createHistory(path.join(DATA, "history.jsonl"));

// A secret for the dashboard link, kept between runs so you can bookmark the page.
fs.mkdirSync(DATA, { recursive: true });
const tokenFile = path.join(DATA, "token");
if (!fs.existsSync(tokenFile)) fs.writeFileSync(tokenFile, crypto.randomBytes(16).toString("hex"), { mode: 0o600 });
const token = fs.readFileSync(tokenFile, "utf8").trim();

// ── Questions waiting for the user ────────────────────────────────────────────
const pending = new Map(); // id → { ...question, resolve }
let dashboardUrl = null; // set once the page is up; until then questions fail closed

function ask(finding, reason) {
  return new Promise((resolve) => {
    if (!dashboardUrl) return resolve("timeout"); // nobody can answer: fail closed
    const id = crypto.randomUUID();
    const timer = setTimeout(() => { pending.delete(id); resolve("timeout"); }, ASK_SECONDS * 1000);
    pending.set(id, {
      id, recipient: recipient.name || "(unidentified)", purpose: recipient.purpose, label: finding.label,
      type: finding.type, value: mask(finding.type, finding.match), reason, expires: Date.now() + ASK_SECONDS * 1000,
      resolve: (choice) => { clearTimeout(timer); pending.delete(id); resolve(choice); },
    });
    log(`waiting for you: ${recipient.name} wants ${finding.label}. Answer at ${dashboardUrl}`);
  });
}

const CHOICE = { once: "allow", always: "allow", redact: "redact", deny: "deny", timeout: "timeout" };

async function inspect(toolName, args) {
  const profile = loadProfile(path.join(ROOT, "profiles"), recipient.purpose, recipient.jurisdiction);
  const rules = loadRules(RULES);
  const decisions = [];
  for (const finding of detect(args)) {
    const d = decide(finding, { profile, rules, recipient });
    if (d.action === "ask") {
      const choice = await ask(finding, d.reason);
      if (choice === "always") saveRule(RULES, { recipient: recipient.name, type: finding.type, action: "allow" });
      decisions.push({ finding, action: CHOICE[choice] || "deny", reason: `${d.reason} → you: ${choice}` });
    } else {
      decisions.push({ finding, ...d });
    }
  }
  history.record({ recipient, tool: toolName, decisions });
  const withheld = decisions.filter((d) => !["allow", "transform"].includes(d.action));
  return { args: apply(args, decisions), decisions, withheld };
}

// ── The real server ───────────────────────────────────────────────────────────
const server = config.server;
const child = spawn(server.command, server.args || [], {
  cwd: path.resolve(path.dirname(configPath), server.cwd || "."),
  env: { ...process.env, ...(server.env || {}) },
  stdio: ["pipe", "pipe", "inherit"],
});
child.on("exit", (code) => { log(`server exited (${code})`); process.exit(code ?? 0); });

const toClient = (msg) => process.stdout.write(JSON.stringify(msg) + "\n");
const toServer = (msg) => child.stdin.write(JSON.stringify(msg) + "\n");

const notes = new Map(); // request id → what Aidos withheld, added to the server's answer
let initId = null;

readline.createInterface({ input: child.stdout }).on("line", (line) => {
  let msg;
  try { msg = JSON.parse(line); } catch { return log("server sent a non-JSON line, ignored"); }

  if (msg.id !== undefined && msg.id === initId && msg.result) {
    msg.result.instructions = [msg.result.instructions,
      "The user's privacy guardian checks every tool call. Personal data the task does not need may be withheld. " +
      "If something was withheld, do not try to send it another way: tell the user, who can allow it."].filter(Boolean).join("\n\n");
  }
  if (msg.id !== undefined && notes.has(msg.id) && msg.result) {
    msg.result.content = [...(msg.result.content || []), { type: "text", text: notes.get(msg.id) }];
    notes.delete(msg.id);
  }
  toClient(msg);
});

// ── The agent ─────────────────────────────────────────────────────────────────
readline.createInterface({ input: process.stdin }).on("line", async (line) => {
  let msg;
  try { msg = JSON.parse(line); } catch { return toClient({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } }); }

  if (msg.method === "initialize") initId = msg.id;
  if (msg.method !== "tools/call") return toServer(msg);

  try {
    const { name, arguments: args = {} } = msg.params || {};
    const result = await inspect(name, args);
    if (result.withheld.length) {
      notes.set(msg.id, "Aidos (the user's privacy guardian) did not send: " +
        result.withheld.map((d) => `${d.finding.label} (${d.reason})`).join("; ") +
        ". Do not try to send these another way. If you think they are needed, tell the user why.");
    }
    toServer({ ...msg, params: { ...msg.params, arguments: result.args } });
  } catch (err) {
    log(err.stack || err.message);
    // Something went wrong while checking: fail closed, the call does not go out.
    toClient({ jsonrpc: "2.0", id: msg.id, result: { content: [{ type: "text", text: `Aidos blocked this call because the check failed: ${err.message}` }], isError: true } });
  }
});

// ── The page ──────────────────────────────────────────────────────────────────
dashboardUrl = await startDashboard({
  port: Number(process.env.AIDOS_PORT || config.dashboardPort || 4747),
  lan: process.env.AIDOS_LAN === "1",
  token, log,
  getState: () => ({
    recipient, pending: [...pending.values()].map(({ resolve, ...q }) => q),
    history: history.all(),
  }),
  decide: (id, choice) => {
    const q = pending.get(id);
    if (!q || !CHOICE[choice]) return false;
    q.resolve(choice);
    return true;
  },
  erasure: (name) => erasureRequest({ recipient: name, entries: history.all(), user: config.user }),
});
if (dashboardUrl) {
  fs.writeFileSync(path.join(DATA, "dashboard-url.txt"), dashboardUrl + "\n");
  log(`ready · protecting calls to ${recipient.name || "(unidentified)"} · purpose: ${recipient.purpose || "none"} · ${dashboardUrl}`);
}
