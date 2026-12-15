// Country pack: Germany. Both German tax numbers use the ISO 7064 MOD 11,10 check digit.

export function mod1110(digits) {
  let product = 10;
  for (const ch of digits.slice(0, -1)) {
    let sum = (Number(ch) + product) % 10;
    if (sum === 0) sum = 10;
    product = (sum * 2) % 11;
  }
  const check = (11 - product) % 10;
  return check === Number(digits.at(-1));
}

// Steuer-ID (personal tax ID): 11 digits, never starting with 0.
const validSteuerId = (s) => /^[1-9]\d{10}$/.test(s) && mod1110(s);

// USt-IdNr (VAT number): DE and 9 digits.
const validUstId = (s) => /^DE\d{9}$/.test(s) && mod1110(s.slice(2));

export default {
  country: "DE",
  detectors: [
    { type: "tax_id", label: "German VAT number (USt-IdNr)", pattern: /\bDE\d{9}\b/g, valid: validUstId },
    { type: "tax_id", label: "German tax ID (Steuer-ID)", pattern: /\b[1-9]\d{10}\b/g, valid: validSteuerId },
  ],
};
