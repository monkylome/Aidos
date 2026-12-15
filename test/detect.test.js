import test from "node:test";
import assert from "node:assert/strict";
import { detect, mask } from "../src/detect.js";

const types = (args) => detect(args).map((f) => f.type).sort();

test("finds IBANs and cards only when their checksums are valid", () => {
  assert.deepEqual(types({ note: "pay DE89370400440532013000" }), ["iban"]);
  assert.deepEqual(types({ note: "pay DE00370400440532013000" }), []);
  assert.deepEqual(types({ note: "card 4111 1111 1111 1111" }), ["card_number"]);
  assert.deepEqual(types({ note: "card 4111 1111 1111 1112" }), []);
});

test("Greek pack: a valid ΑΦΜ is found, random 9 digits are not", () => {
  assert.deepEqual(types({ note: "ΑΦΜ 090000045" }), ["tax_id"]);
  assert.deepEqual(types({ note: "order 123456789" }), []);
});

test("health mentioned in free text is found", () => {
  assert.deepEqual(types({ notes: "He was on sick leave" }), ["health"]);
});

test("field names are enough for special categories", () => {
  assert.deepEqual(types({ nationality: "Iranian", marital_status: "married" }), ["family_status", "nationality"]);
});

test("masked values never contain the real value", () => {
  assert.equal(mask("iban", "DE89370400440532013000"), "****3000");
  assert.equal(mask("email", "maria@example.com"), "m***@example.com");
  assert.equal(mask("health", "sick leave"), "(hidden)");
});
