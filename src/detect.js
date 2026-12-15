// detect.js: finds personal data in what an agent is about to send.
//
// Deterministic first: patterns with real checksums (IBAN, cards, national IDs) and field names.
// No AI here. A finding says WHAT it is and WHERE it is; policy.js decides what to do with it.

import { luhn } from "./packs/gr.js";
import gr from "./packs/gr.js";
import es from "./packs/es.js";
import de from "./packs/de.js";
import us from "./packs/us.js";

const PACKS = [gr, es, de, us]; // country packs: add yours here

// IBAN: country code, 2 check digits, up to 30 letters/digits. Valid only if mod-97 == 1.
function validIban(raw) {
  const s = raw.replace(/\s+/g, "").toUpperCase();
  if (!/^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/.test(s)) return false;
  const moved = s.slice(4) + s.slice(0, 4);
  const digits = moved.replace(/[A-Z]/g, (c) => String(c.charCodeAt(0) - 55));
  let rem = 0;
  for (const ch of digits) rem = (rem * 10 + Number(ch)) % 97;
  return rem === 1;
}

// Patterns found inside any text, wherever the agent put them.
const VALUE_DETECTORS = [
  { type: "iban", label: "Bank account (IBAN)", pattern: /\b[A-Z]{2}\d{2}(?:\s?[A-Z0-9]{2,4}){3,8}\b/g, valid: validIban },
  {
    type: "card_number", label: "Payment card number", pattern: /\b(?:\d[ -]?){12,18}\d\b/g,
    valid: (m) => { const d = m.replace(/\D/g, ""); return d.length >= 13 && d.length <= 19 && luhn(d); },
  },
  { type: "email", label: "Email address", pattern: /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g },
  { type: "phone", label: "Phone number", pattern: /\+\d{1,3}[\s-]?\d(?:[\d\s-]{6,14})\d/g },
  ...PACKS.flatMap((p) => p.detectors),
];

// Health and other special categories mentioned in free text (a few languages to start with).
// Phase 2 replaces this list with a small local model; the list stays as a fast first pass.
const TEXT_TOPICS = [
  { type: "health", label: "Health information", pattern: /\b(sick leave|illness|diagnos\w*|medical|pregnan\w*|disabilit\w*|allerg\w*|therapy|chemotherapy|depress\w*|άδεια ασθενείας|ασθένει\w*|διάγνωση|εγκυμοσύνη|αναπηρία|baja médica|enfermedad|krankheit|arbeitsunfähig)\b/giu },
  { type: "religion", label: "Religion", pattern: /\b(muslim|christian|jewish|hindu|buddhist|religio\w*|θρήσκευμα)\b/giu },
];

// Field names say a lot: { "nationality": "..." } is nationality whatever its value looks like.
const KEY_HINTS = [
  [/ssn|social.?security/i, "national_id", "Social Security number (SSN)"],
  [/immigration|citizenship|visa.?status|residency.?status/i, "immigration_status", "Citizenship or immigration status"],
  [/criminal|conviction|arrest|felony/i, "criminal_history", "Criminal history"],
  [/passport/i, "passport", "Passport number"],
  [/nationality|υπηκοότητα|εθνικότητα/i, "nationality", "Nationality"],
  [/religio/i, "religion", "Religion"],
  [/marital|family.?status|children|οικογενειακ/i, "family_status", "Family status"],
  [/health|medical|diagnos|illness|sick/i, "health", "Health information"],
  [/salary|income|wage|μισθ|εισόδημα/i, "income", "Income"],
  // Tax and VAT numbers go by local names: AFM (GR), NIF / NIE / CIF / IVA (ES), USt-IdNr / Steuer-ID (DE)…
  [/tax.?id|αφμ|(?:^|[^a-z])(vat|tin|afm|nif|nie|cif|iva|ust.?id(?:nr)?|steuer.?id|steuernummer)(?:[^a-z]|$)/i, "tax_id", "Tax or VAT number"],
  [/iban|bank.?account/i, "iban", "Bank account (IBAN)"],
  [/card.?(number|no)|credit.?card/i, "card_number", "Payment card number"],
  [/^(full.?)?name$|first.?name|last.?name|surname|όνομα/i, "name", "Name"],
  [/e.?mail/i, "email", "Email address"],
  [/phone|mobile|τηλέφωνο/i, "phone", "Phone number"],
  [/address|street|διεύθυνση/i, "address", "Postal address"],
  [/birth|dob|γέννησης/i, "birth_date", "Date of birth"],
];

// Walk the arguments: every leaf value with its path, e.g. ["client", "iban"].
function leaves(value, path = []) {
  if (value === null || value === undefined) return [];
  if (Array.isArray(value)) return value.flatMap((v, i) => leaves(v, [...path, i]));
  if (typeof value === "object") return Object.entries(value).flatMap(([k, v]) => leaves(v, [...path, k]));
  return [{ path, key: String(path.at(-1) ?? ""), text: String(value) }];
}

export function detect(args) {
  const findings = [];
  const seen = new Set();
  const add = (f) => {
    const id = `${f.path.join(".")}|${f.type}|${f.match}`;
    if (!seen.has(id)) { seen.add(id); findings.push(f); }
  };

  for (const leaf of leaves(args)) {
    // 1. The field name, if it is telling: the whole value is that type.
    const hint = KEY_HINTS.find(([re]) => re.test(leaf.key));
    if (hint && leaf.text.trim()) {
      add({ type: hint[1], label: hint[2], path: leaf.path, match: leaf.text, whole: true, how: `field "${leaf.key}"` });
    }
    // 2. Patterns inside the value (catches an IBAN pasted into a "notes" field, too).
    for (const d of VALUE_DETECTORS) {
      for (const m of leaf.text.matchAll(d.pattern)) {
        if (d.valid && !d.valid(m[0])) continue;
        if (hint && hint[1] === d.type) continue; // already found by field name
        add({ type: d.type, label: d.label, path: leaf.path, match: m[0], whole: m[0] === leaf.text, how: d.valid ? "pattern + checksum" : "pattern" });
      }
    }
    for (const t of TEXT_TOPICS) {
      for (const m of leaf.text.matchAll(t.pattern)) {
        if (hint && hint[1] === t.type) continue;
        add({ type: t.type, label: t.label, path: leaf.path, match: m[0], whole: false, how: `words ("${m[0]}")` });
      }
    }
  }
  return dropOverlaps(findings);
}

// A 13-digit card number also contains 9 and 11 digit runs: keep the strongest finding per span.
function dropOverlaps(findings) {
  const rank = { iban: 3, card_number: 3, tax_id: 2, national_id: 2 };
  return findings.filter((f) => !findings.some((g) =>
    g !== f && g.path.join(".") === f.path.join(".") && !f.whole &&
    g.match.length > f.match.length && g.match.includes(f.match) && (rank[g.type] || 0) >= (rank[f.type] || 0)));
}

// For the history: never store the real value. "GR16 **** **** 1234", "a***@mail.com".
export function mask(type, value) {
  const v = String(value);
  if (type === "email") return v.replace(/^(.).*(@.*)$/, "$1***$2");
  if (type === "name") return v.split(/\s+/).map((w) => w[0] + "***").join(" ");
  if (type === "income") return "(amount hidden)";
  if (["health", "religion", "nationality", "immigration_status", "family_status", "criminal_history"].includes(type)) return "(hidden)";
  const tail = v.replace(/\s/g, "").slice(-4);
  return v.length <= 4 ? "****" : `****${tail}`;
}
