// policy.js: for each finding, decide allow / ask / block / transform, and say why.
//
// Order of authority:
//   1. The user's own rules (rules.json): the user always has the last word.
//   2. Who is asking: an unidentified recipient gets nothing personal.
//   3. The purpose profile: what this kind of task actually needs (profiles/*.json).
//   4. Anything not covered: ask the user. If nobody answers, nothing is sent (fail-closed).

import fs from "node:fs";
import path from "node:path";

// Laws differ by place, so a profile can have local versions: rental_application.us-ca-sf.json
// is used for jurisdiction "US-CA-SF", then rental_application.us-ca.json, then rental_application.json.
export function loadProfile(dir, purpose, jurisdiction = "") {
  const parts = jurisdiction.toLowerCase().split("-").filter(Boolean);
  for (let n = parts.length; n >= 0; n--) {
    const suffix = n ? `.${parts.slice(0, n).join("-")}` : "";
    const file = path.join(dir, `${purpose}${suffix}.json`);
    if (fs.existsSync(file)) return JSON.parse(fs.readFileSync(file, "utf8"));
  }
  return null;
}

export function loadRules(file) {
  try { return JSON.parse(fs.readFileSync(file, "utf8")); } catch { return []; }
}

export function saveRule(file, rule) {
  const rules = loadRules(file).filter((r) => !(r.recipient === rule.recipient && r.type === rule.type));
  rules.push({ ...rule, created: new Date().toISOString() });
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(rules, null, 2));
}

export function decide(finding, { profile, rules, recipient }) {
  const { type } = finding;

  const own = rules.find((r) => r.type === type && (r.recipient === recipient.name || r.recipient === "*"));
  if (own) return { action: own.action, reason: `Your rule: ${own.action} ${type} to ${own.recipient === "*" ? "anyone" : own.recipient}` };

  if (!recipient.name || !recipient.contact) {
    return { action: "block", reason: "The recipient has not said who they are or how to reach them, so it gets nothing personal" };
  }

  if (!profile) return { action: "ask", reason: `No profile for the purpose "${recipient.purpose}": you decide` };

  const label = profile.purpose.replace(/_/g, " ");
  const why = profile.reasons?.[type]; // a local profile can say which law applies
  if (profile.never?.includes(type)) return { action: "block", reason: why || `Not needed for ${label}` };
  if (profile.transform?.[type]) return { action: "transform", to: profile.transform[type], reason: why || `For ${label}, a range is enough: the exact figure stays with you` };
  if (profile.allowed?.includes(type)) return { action: "allow", reason: why || `Needed for ${label}` };
  if (profile.ask?.includes(type)) {
    return { action: "ask", reason: why || profile.conditions?.[type] || `Sometimes needed for ${label}: your call` };
  }
  return { action: "ask", reason: `Not covered by the ${label} profile: your call` };
}

// Produce what is actually sent. The original arguments are never changed.
export function apply(args, decisions) {
  const out = structuredClone(args);
  for (const { finding: f, action, to } of decisions) {
    if (action === "allow") continue;
    const parent = f.path.slice(0, -1).reduce((o, k) => o?.[k], out);
    const key = f.path.at(-1);
    if (!parent || parent[key] === undefined) continue;
    const current = String(parent[key]);

    if (action === "transform" && to === "income_range") {
      const n = Number(current.replace(/[^\d.]/g, ""));
      parent[key] = Number.isFinite(n) && n > 0 ? `over ${Math.floor(n / 500) * 500}` : "[withheld]";
    } else if (f.whole && !Array.isArray(parent) && action !== "redact") {
      delete parent[key]; // the field simply doesn't leave
    } else {
      const placeholder = `[${f.type.replace(/_/g, " ")} withheld]`;
      parent[key] = current.split(f.match).join(placeholder);
    }
  }
  return out;
}
