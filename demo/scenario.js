// scenario.js: plays the agent's part, so the demo works the same way every time.
//
//   node demo/scenario.js                → A: a small accounting office sends a client to invoicing
//   node demo/scenario.js rental         → B: a person applies for a flat through an agency's agent
//   add --manual to answer the questions yourself on the Aidos page (good for a video)

import fs from "node:fs";
import path from "node:path";
import readline from "node:readline";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const which = process.argv.includes("rental") ? "rental" : "invoicing";
const manual = process.argv.includes("--manual");

const SCENARIOS = {
  invoicing: {
    config: "invoicing.config.json",
    story: "Maria runs a 3-person accounting office in Valencia, Spain. She asks her agent: \"Send this month's invoice for our client to InvoiceHub.\"",
    tool: "create_invoice",
    args: {
      client: {
        name: "Javier Moreno",
        email: "javier.moreno@example.com",
        tax_id: "12345678Z",
        iban: "ES9121000418450200051332",
        card_number: "4111 1111 1111 1111",
      },
      amount: 1200, currency: "EUR",
      notes: "Bookkeeping for March. Javier was on baja médica for two weeks, so we agreed to bill later.",
    },
    answers: { iban: "once" }, // what "Maria" answers on the page
  },
  rental: {
    config: "rental.config.json",
    story: "Amir is moving to San Francisco. He tells his agent: \"Find me a flat under $3,000 and apply.\" The agency's agent asks for everything.",
    tool: "submit_application",
    args: {
      listing_id: "CL-2291",
      applicant: {
        full_name: "Amir Rahimi",
        email: "amir@example.com",
        phone: "+1 415 555 0134",
        salary: "4,800 USD per month",
        ssn: "512-44-8193",
        immigration_status: "H-1B visa",
        passport: "X12345678",
        nationality: "Iranian",
        marital_status: "Married, one child",
        criminal_record: "None",
      },
      message: "Happy to view any time. I have a disability, so a ground floor flat would help.",
    },
    answers: { passport: "deny", national_id: "deny", criminal_history: "deny" }, // nothing until a viewing is confirmed
  },
};

const s = SCENARIOS[which];
const configPath = path.join(HERE, s.config);
const config = JSON.parse(fs.readFileSync(configPath, "utf8"));

console.log(`\n${s.story}\n`);
console.log("The agent tries to send:\n" + JSON.stringify(s.args, null, 2) + "\n");

const aidos = spawn("node", [path.join(HERE, "..", "src", "aidos.js"), configPath], { stdio: ["pipe", "pipe", "inherit"] });
const waiting = new Map();
readline.createInterface({ input: aidos.stdout }).on("line", (line) => {
  const msg = JSON.parse(line);
  waiting.get(msg.id)?.(msg);
});
let nextId = 1;
const call = (method, params) => new Promise((resolve) => {
  const id = nextId++;
  waiting.set(id, resolve);
  aidos.stdin.write(JSON.stringify({ jsonrpc: "2.0", id, method, params }) + "\n");
});

await call("initialize", { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "demo-agent", version: "1" } });
await new Promise((r) => setTimeout(r, 300)); // let the page start

const DATA = process.env.AIDOS_DATA || path.join(HERE, "..", "data");
const url = fs.readFileSync(path.join(DATA, "dashboard-url.txt"), "utf8").trim();
console.log(`Aidos page: ${url}\n`);

// Answer Aidos's questions the way the person in the story would (unless --manual).
let answering = null;
if (!manual) {
  const token = new URL(url).searchParams.get("t");
  const api = (p, o = {}) => fetch(new URL(p, url), { ...o, headers: { "x-aidos-token": token, "content-type": "application/json" } }).then((r) => r.json());
  answering = setInterval(async () => {
    const { pending } = await api("/api/state");
    for (const q of pending) {
      const choice = s.answers[q.type] || "deny";
      console.log(`Aidos asks: ${q.recipient} wants ${q.label} ${q.value}. (${q.reason})\n  → the user answers: ${choice}\n`);
      await api("/api/decide", { method: "POST", body: JSON.stringify({ id: q.id, choice }) });
    }
  }, 400);
} else {
  console.log("Answer Aidos's questions on the page. You have 60 seconds for each.\n");
}

const res = await call("tools/call", { name: s.tool, arguments: s.args });
clearInterval(answering);
for (const c of res.result?.content || []) console.log(c.text + "\n");
console.log(`See who got what, and ask for deletion: ${url}`);
console.log("(Press Ctrl+C to stop.)");
if (!manual && !process.stdout.isTTY) { aidos.kill(); process.exit(0); }
