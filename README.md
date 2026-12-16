<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/brand/aidos-mark.svg">
    <img src="docs/brand/aidos-mark-dark.svg" alt="Aidos logo: a doorway with one dot crossing it" width="96">
  </picture>
</p>

<p align="center"><b>No reason, no passage.</b></p>

# Aidos

**A privacy guardian for AI agents. Personal data leaves only if the task needs it, or if you say yes. If you don't answer, nothing is sent.**

> *Aidos* (αἰδώς) is ancient Greek for the sense of discretion: knowing what not to say, and to whom. Prototype, December 2026.

### ▶ Watch the 2-minute video

<a href="https://youtu.be/FImuRUX9MDU"><img src="docs/video.png" alt="Watch the Aidos video on YouTube" width="640"></a>

![The Aidos page: a question waiting for an answer, who got what, and the history](docs/dashboard.png)

---

## Why

AI agents are starting to act for us: they fill in forms, talk to services and, more and more, talk to *other agents* through MCP. They are helpful, and they overshare. An agent asked to "send the invoice" sends the whole client file. An agent asked to "apply for this flat" answers every question the landlord's agent asks, including nationality and health.

Big companies can put a gateway in front of their agents. A three-person accounting office, a clinic, or a person looking for a home cannot. **Aidos is that gateway for everyone else: it runs on your own computer and works for you, not for the company on the other side.**

## Two stories

**A. Maria runs a 3-person accounting office in Valencia, Spain.** She asks her agent to send this month's invoice for a client to an invoicing service. The agent tries to send the client's whole file.

| What the agent tried to send | Aidos |
|---|---|
| Name, email, NIF (Spanish tax number) | ✅ sent: an invoice needs them |
| Bank account (IBAN) | ❓ asks Maria: sent once, because she said yes |
| Card number | ❌ blocked: an invoice doesn't need it |
| "Javier was on **baja médica** (Spanish for sick leave) for two weeks" | 🔒 that phrase is withheld: health data |

**B. Amir is moving to San Francisco.** His agent applies for a flat through a letting agency's agent, which asks for everything. Each answer from Aidos names the law behind it.

| What the agency asked for | Aidos | Why |
|---|---|---|
| Name, email, phone | ✅ sent | needed to apply |
| Salary: $4,800 a month | ↘ sent as "over 4500" | a range shows ability to pay |
| Citizenship or immigration status | ❌ blocked | California: landlords may not ask (Civil Code 1940.3) |
| Nationality, marital status, a disability | ❌ blocked | Fair Housing Act |
| SSN | ❓ asks Amir | California: an SSN can't be required; a passport can be offered instead |
| Criminal record | ❓ asks Amir | San Francisco Fair Chance Ordinance covers affordable housing |

Afterwards, both can open the page, see **who got what**, and press **Ask to delete**: Aidos writes the request under the law where the recipient is, for them to read and send. Maria's is a GDPR erasure request (Articles 17 and 19, one month). Amir's is a CCPA deletion request (Civil Code 1798.105, 45 days).

## How it decides

Aidos does not guess, and an AI does not decide for you. In order:

1. **Your own rules** always win. Say "always" once and it becomes a rule you can read and delete (`data/rules.json`).
2. **Who is asking.** A recipient that doesn't say who it is and how to reach it gets nothing personal.
3. **What the purpose needs, where you are.** Open, editable *purpose profiles* (`profiles/*.json`) say what an invoice, a rental application, a delivery… actually needs, what can be sent as a range, and what is never needed. A profile can have local versions with the law behind each answer (`rental_application.us-ca-sf.json`).
4. **Anything else: you decide.** If nobody answers in 60 seconds, nothing is sent (fail-closed).

Detection is deterministic: real checksums for IBANs, cards and national IDs, field names, and words for health and other special categories. Country packs add national tax, VAT and ID numbers, each with its real check: `gr.js` (Greece: ΑΦΜ and EL VAT, ΑΜΚΑ), `es.js` (Spain: NIF, NIE, NIF-IVA), `de.js` (Germany: Steuer-ID, USt-IdNr), `us.js` (United States: SSN). Anyone can write one for their country.

Aidos keeps only **masked** values in its history (`****3000`, `d***@example.com`), so the history can't become a leak itself.

## How it works

```
[your agent, e.g. Claude Desktop] ──► [Aidos] ──► [an MCP server / another agent]
                                          │
                                          ▼
                              [the Aidos page: computer or phone]
```

Aidos is itself an MCP server. Your agent starts Aidos instead of the real server; Aidos starts the real server and passes every message through, checking each tool call on the way out. The agent is told what was withheld and asked not to send it another way.

No dependencies: Node.js only.

## Try it

You need [Node.js](https://nodejs.org) 20 or newer.

```bash
npm run demo           # story A: the accounting office
npm run demo:rental    # story B: the flat
npm test               # checks for the detectors and the rules
```

The demo plays the agent and the person, so it runs the same way every time. Open the link it prints to see the page. To answer the questions yourself, add `-- --manual`.

### With Claude Desktop

Add Aidos to Claude Desktop's settings file (`claude_desktop_config.json`, in Claude Desktop: Settings → Developer → Edit Config), with the full path to this folder:

```json
{
  "mcpServers": {
    "invoicehub (via Aidos)": {
      "command": "node",
      "args": ["/FULL/PATH/aidos/src/aidos.js", "/FULL/PATH/aidos/demo/invoicing.config.json"]
    }
  }
}
```

Restart Claude Desktop, open the page from `data/dashboard-url.txt`, and ask Claude something like:

> Create an invoice in InvoiceHub for my client Javier Moreno, javier.moreno@example.com, NIF 12345678Z, IBAN ES9121000418450200051332, card 4111 1111 1111 1111, €1,200 for March bookkeeping. Note that he was on sick leave for two weeks.

To protect a real MCP server, copy a config file and change `recipient` and `server`.

### On your phone

Start with `AIDOS_LAN=1` and open the page link on your phone, on the same Wi-Fi. The link carries a secret token, so no other page or device can answer for you.

## What's next

- **Phone approvals with notifications**, then a mobile app.
- **A small local model** for what rules can't catch, which *suggests* and never decides.
- **More purpose profiles and country packs**, written with data protection experts and the community.
- **An open way for agents to declare who they are and why they need each piece of data**, so Aidos can check the claim.
- **A keyboard for phones** that warns before you share personal data in any app.

## Limits

- Aidos sees what passes through it. It can't see what the recipient does afterwards; that's why the erasure request asks the recipient to inform everyone it shared the data with (GDPR Article 19; under the CCPA, to tell its service providers).
- Word lists miss things. That's why anything unclear goes to you, and why nothing goes out without an answer.
- The GDPR and CCPA requests and the legal reasons in the profiles are templates, not legal advice. They should be reviewed by lawyers in each place.

## Project layout

```
src/
  aidos.js        the MCP proxy: starts the real server, checks every tool call
  detect.js       finds personal data (checksums, field names, words)
  packs/          country packs: tax, VAT and ID numbers (Greece, Spain, Germany, US)
  policy.js       decides allow / ask / block / send as a range, and why
  history.js      who got what (masked values only)
  erasure.js      the deletion request: GDPR (EU) or CCPA (California)
  dashboard.js    the local page for questions and history
profiles/         what each purpose needs, with local versions (rental application in San Francisco)
demo/             pretend services and the two stories
test/             node:test, no dependencies
docs/             architecture, how to write profiles and country packs
```

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md), [docs/architecture.md](docs/architecture.md) and [docs/profiles-and-packs.md](docs/profiles-and-packs.md). To report a security problem, see [SECURITY.md](SECURITY.md).

## License

Aidos is free software under the [GNU Affero General Public License v3.0](LICENSE) (AGPL-3.0-only). You can use, study, change and share it. If you change it and offer it to others, including as a service over a network, you must share your changes under the same license.

For a commercial license without these terms, open an issue or contact the author through GitHub.
