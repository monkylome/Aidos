// history.js: "who got what". One line per piece of data per call, in data/history.jsonl.
// Only masked values are stored: the history itself must not become a leak.

import fs from "node:fs";
import path from "node:path";
import { mask } from "./detect.js";

export function createHistory(file) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  return {
    record({ recipient, tool, decisions }) {
      const at = new Date().toISOString();
      const lines = decisions.map(({ finding, action, reason }) => JSON.stringify({
        at, recipient: recipient.name || "(unidentified)", contact: recipient.contact || "", purpose: recipient.purpose || "",
        jurisdiction: recipient.jurisdiction || "",
        tool, type: finding.type, label: finding.label, value: mask(finding.type, finding.match),
        field: finding.path.join("."), action, sent: action === "allow" || action === "transform", reason,
      }));
      if (lines.length) fs.appendFileSync(file, lines.join("\n") + "\n");
    },
    all() {
      if (!fs.existsSync(file)) return [];
      return fs.readFileSync(file, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l));
    },
  };
}
