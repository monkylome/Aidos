// Country pack: Greece. Adds national identifiers that generic detectors can't know about.
// The ΑΦΜ is both the tax ID and, with the EL prefix, the VAT number.
// A pack is just a list of detectors. Anyone can write one for their country (see README).

// ΑΦΜ (tax ID): 9 digits, last digit is a checksum.
function validAfm(d) {
  if (!/^\d{9}$/.test(d) || d === "000000000") return false;
  let sum = 0;
  for (let i = 0; i < 8; i++) sum += Number(d[i]) * 2 ** (8 - i);
  return (sum % 11) % 10 === Number(d[8]);
}

// ΑΜΚΑ (social security no.): 11 digits, starts with a birth date (DDMMYY), Luhn checksum.
function validAmka(d) {
  if (!/^\d{11}$/.test(d)) return false;
  const day = Number(d.slice(0, 2)), month = Number(d.slice(2, 4));
  if (day < 1 || day > 31 || month < 1 || month > 12) return false;
  return luhn(d);
}

export function luhn(digits) {
  let sum = 0, double = false;
  for (let i = digits.length - 1; i >= 0; i--) {
    let n = Number(digits[i]);
    if (double) { n *= 2; if (n > 9) n -= 9; }
    sum += n; double = !double;
  }
  return sum % 10 === 0;
}

export default {
  country: "GR",
  detectors: [
    { type: "tax_id", label: "Greek VAT number (EL + ΑΦΜ)", pattern: /\bEL\d{9}\b/g, valid: (s) => validAfm(s.slice(2)) },
    { type: "tax_id", label: "Greek tax ID (ΑΦΜ)", pattern: /\b\d{9}\b/g, valid: validAfm },
    { type: "national_id", label: "Greek social security no. (ΑΜΚΑ)", pattern: /\b\d{11}\b/g, valid: validAmka },
  ],
};
