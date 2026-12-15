import test from "node:test";
import assert from "node:assert/strict";
import { erasureRequest } from "../src/gdpr.js";

const entries = [
  { at: "2026-12-01T10:00:00Z", recipient: "CityLets", contact: "privacy@citylets.example", label: "Email address", sent: true },
  { at: "2026-12-01T10:00:00Z", recipient: "CityLets", contact: "privacy@citylets.example", label: "Nationality", sent: false },
];

test("the erasure request lists only what was actually sent", () => {
  const letter = erasureRequest({ recipient: "CityLets", entries, user: { name: "Amir", email: "a@x.y" } });
  assert.match(letter.text, /Email address/);
  assert.doesNotMatch(letter.text, /Nationality/);
  assert.match(letter.text, /Article 17/);
  assert.match(letter.text, /Article 19/);
  assert.equal(letter.contact, "privacy@citylets.example");
});

test("no request for a recipient that got nothing", () => {
  assert.equal(erasureRequest({ recipient: "Nobody", entries, user: {} }), null);
});
