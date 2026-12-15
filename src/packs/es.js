// Country pack: Spain. The NIF (from the DNI) and the NIE are both used as tax IDs;
// with the ES prefix, the NIF is also the VAT (IVA) number: the NIF-IVA.
// Both end in a check letter: the number modulo 23, looked up in this table.

const LETTERS = "TRWAGMYFPDXBNJZSQVHLCKE";

// DNI / NIF: 8 digits and a check letter, e.g. 12345678Z.
function validDni(s) {
  const m = /^(\d{8})([A-Z])$/.exec(s);
  return Boolean(m) && LETTERS[Number(m[1]) % 23] === m[2];
}

// NIE (foreign residents): X, Y or Z, 7 digits and a check letter. X/Y/Z count as 0/1/2.
function validNie(s) {
  const m = /^([XYZ])(\d{7})([A-Z])$/.exec(s);
  return Boolean(m) && LETTERS[Number("XYZ".indexOf(m[1]) + m[2]) % 23] === m[3];
}

export default {
  country: "ES",
  detectors: [
    { type: "tax_id", label: "Spanish VAT number (NIF-IVA)", pattern: /\bES\d{8}[A-Z]\b/g, valid: (s) => validDni(s.slice(2)) },
    { type: "tax_id", label: "Spanish tax ID (NIF)", pattern: /\b\d{8}[A-Z]\b/g, valid: validDni },
    { type: "tax_id", label: "Spanish foreigner ID (NIE)", pattern: /\b[XYZ]\d{7}[A-Z]\b/g, valid: validNie },
  ],
};
