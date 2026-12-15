# Purpose profiles and country packs

Both are small files anyone can write. They are how Aidos grows: one purpose, one country at a time.

## Purpose profiles

A profile says what a kind of task actually needs. File: `profiles/<purpose>.json`, where `<purpose>` is the value of `recipient.purpose` in a config.

```json
{
  "purpose": "rental_application",
  "description": "Applying to rent a home through a landlord's or agency's agent.",
  "source": "Where the rules come from: a law, a regulator's guidance, a practice.",
  "allowed": ["name", "email", "phone"],
  "ask": ["iban", "address", "passport"],
  "never": ["nationality", "health", "religion", "family_status"],
  "transform": { "income": "income_range" },
  "conditions": { "passport": "Only once a viewing is confirmed." }
}
```

| Key | Meaning |
|---|---|
| `allowed` | sent without asking |
| `ask` | the user decides; `conditions` gives the question its reason |
| `never` | not sent |
| `transform` | sent in a reduced form (`income_range` is the only one so far) |
| `reasons` | optional: the reason shown to the user for a type, e.g. the law behind it |

A type not listed anywhere is asked about.

**Local versions.** Laws differ by place. Add the jurisdiction to the file name: `rental_application.us-ca-sf.json` is used for a recipient with `"jurisdiction": "US-CA-SF"`, and falls back to `rental_application.us-ca.json`, `rental_application.us.json` and finally `rental_application.json`. Put the law behind each answer in `reasons`.

**Data types:** `name`, `email`, `phone`, `address`, `birth_date`, `tax_id`, `national_id`, `passport`, `iban`, `card_number`, `income`, `health`, `religion`, `nationality`, `immigration_status`, `family_status`, `criminal_history`.

**Good practice:** fill in `source`. A profile is a claim about what a task needs; say what it is based on, so others can check it.

## Country packs

A pack adds national identifiers. File: `src/packs/<country>.js`, added to `PACKS` in `src/detect.js`.

```js
export default {
  country: "GR",
  detectors: [
    { type: "tax_id", label: "Greek tax ID (ΑΦΜ)", pattern: /\b\d{9}\b/g, valid: validAfm },
  ],
};
```

- `pattern` must use the `g` flag.
- `valid` should check the identifier's real checksum or structure. Without it, any 9 digits would be a tax ID; with it, an order number is not.
- Add tests: one valid identifier that is found, one look-alike that is not.
