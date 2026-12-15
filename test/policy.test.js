import test from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { detect } from "../src/detect.js";
import { decide, apply, loadProfile } from "../src/policy.js";

const PROFILES = fileURLToPath(new URL("../profiles", import.meta.url));
const decideAll = (args, ctx) => detect(args).map((finding) => ({ finding, ...decide(finding, ctx) }));

test("rental: nationality blocked, salary sent as a range, passport asks", () => {
  const profile = loadProfile(PROFILES, "rental_application");
  const recipient = { name: "CityLets", contact: "x@y.z", purpose: "rental_application" };
  const args = { nationality: "Iranian", salary: "2850", passport: "X12345678" };
  const d = decideAll(args, { profile, rules: [], recipient });
  assert.deepEqual(Object.fromEntries(d.map((x) => [x.finding.type, x.action])), { nationality: "block", income: "transform", passport: "ask" });
  assert.deepEqual(apply(args, d.filter((x) => x.action !== "ask")), { salary: "over 2500", passport: "X12345678" });
});

test("invoicing: the card leaves the call, a health phrase is cut from the notes", () => {
  const profile = loadProfile(PROFILES, "invoicing");
  const recipient = { name: "InvoiceHub", contact: "x@y.z", purpose: "invoicing" };
  const args = { client: { tax_id: "12345678Z", card_number: "4111 1111 1111 1111" }, notes: "on sick leave in March" };
  const out = apply(args, decideAll(args, { profile, rules: [], recipient }));
  assert.deepEqual(out, { client: { tax_id: "12345678Z" }, notes: "on [health withheld] in March" });
});

test("San Francisco: the local profile applies and names the law", () => {
  const profile = loadProfile(PROFILES, "rental_application", "US-CA-SF");
  assert.equal(profile.jurisdiction, "US-CA-SF");
  const recipient = { name: "CityLets", contact: "x@y.z", purpose: "rental_application" };
  const d = decideAll({ immigration_status: "H-1B visa", ssn: "512-44-8193" }, { profile, rules: [], recipient });
  const by = Object.fromEntries(d.map((x) => [x.finding.type, x]));
  assert.equal(by.immigration_status.action, "block");
  assert.match(by.immigration_status.reason, /1940\.3/);
  assert.equal(by.national_id.action, "ask");
});

test("a place without its own profile falls back to the general one", () => {
  assert.equal(loadProfile(PROFILES, "rental_application", "DE-BE").jurisdiction, undefined);
  assert.equal(loadProfile(PROFILES, "rental_application", "US-CA").purpose, "rental_application");
});

test("an unidentified recipient gets nothing personal", () => {
  const [finding] = detect({ email: "a@b.co" });
  assert.equal(decide(finding, { profile: null, rules: [], recipient: { name: "x" } }).action, "block");
});

test("the user's own rule wins over the profile", () => {
  const [finding] = detect({ nationality: "Greek" });
  const profile = { purpose: "rental_application", never: ["nationality"] };
  const rules = [{ recipient: "CityLets", type: "nationality", action: "allow" }];
  assert.equal(decide(finding, { profile, rules, recipient: { name: "CityLets", contact: "c" } }).action, "allow");
});

test("no profile for the purpose: the user decides", () => {
  const [finding] = detect({ email: "a@b.co" });
  assert.equal(decide(finding, { profile: null, rules: [], recipient: { name: "x", contact: "y", purpose: "travel" } }).action, "ask");
});
