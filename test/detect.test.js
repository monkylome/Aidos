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

test("VAT numbers: Greek (EL), Spanish (ES), German (DE), each with its own check", () => {
  assert.deepEqual(types({ vat_note: "EL090000045" }), ["tax_id"]);
  assert.deepEqual(types({ note: "ES12345678Z" }), ["tax_id"]);
  assert.deepEqual(types({ note: "DE136695976" }), ["tax_id"]);
  assert.deepEqual(types({ note: "DE136695977" }), []);
});

test("German pack: a valid Steuer-ID is found, a wrong check digit is not", () => {
  assert.deepEqual(types({ note: "Steuer-ID 86095742719" }), ["tax_id"]);
  assert.deepEqual(types({ note: "ref 86095742718" }), []);
});

test("local names of tax fields are understood, and words that only contain them are not", () => {
  for (const key of ["vat", "afm", "nif", "nif_iva", "cif", "USt-IdNr", "steuernummer", "tax_id"]) {
    assert.deepEqual(types({ [key]: "123" }), ["tax_id"], key);
  }
  assert.deepEqual(types({ private_notes: "123", activity: "123" }), []);
});

test("Spanish pack: valid NIF and NIE are found, a wrong check letter is not", () => {
  assert.deepEqual(types({ note: "NIF 12345678Z" }), ["tax_id"]);
  assert.deepEqual(types({ note: "NIE X1234567L" }), ["tax_id"]);
  assert.deepEqual(types({ note: "NIF 12345678A" }), []);
});

test("US pack: an SSN with dashes is found; impossible ones (000, 666, 9xx) are not", () => {
  assert.deepEqual(types({ note: "SSN 512-44-8193" }), ["national_id"]);
  assert.deepEqual(types({ note: "000-44-8193 666-44-8193 912-44-8193" }), []);
  assert.deepEqual(types({ ssn: "512448193" }), ["national_id"]);
});

test("immigration status and criminal history are found by field name", () => {
  assert.deepEqual(types({ immigration_status: "H-1B visa", criminal_record: "none" }), ["criminal_history", "immigration_status"]);
});

test("health mentioned in free text is found, in more than one language", () => {
  assert.deepEqual(types({ notes: "He was on sick leave" }), ["health"]);
  assert.deepEqual(types({ notes: "Estuvo de baja médica" }), ["health"]);
});

test("field names are enough for special categories", () => {
  assert.deepEqual(types({ nationality: "Iranian", marital_status: "married" }), ["family_status", "nationality"]);
});

test("masked values never contain the real value", () => {
  assert.equal(mask("iban", "DE89370400440532013000"), "****3000");
  assert.equal(mask("email", "maria@example.com"), "m***@example.com");
  assert.equal(mask("health", "sick leave"), "(hidden)");
});
