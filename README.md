# Aidos

**A privacy guardian for AI agents. Personal data leaves only if the task needs it, or if you say yes. If you don't answer, nothing is sent.**

> *Aidos* (αἰδώς) is ancient Greek for the sense of discretion: knowing what not to say, and to whom. Prototype, December 2026.

![The Aidos page: a question waiting for an answer, who got what, and the history](docs/dashboard.png)

---

## Why

AI agents are starting to act for us: they fill in forms, talk to services and, more and more, talk to *other agents* through MCP. They are helpful, and they overshare. An agent asked to "send the invoice" sends the whole client file. An agent asked to "apply for this flat" answers every question the landlord's agent asks, including nationality and health.

Big companies can put a gateway in front of their agents. A three-person accounting office, a clinic, or a person looking for a home cannot. **Aidos is that gateway for everyone else: it runs on your own computer and works for you, not for the company on the other side.**

## Two stories

**A. Maria runs a 3-person accounting office in Valencia, Spain.** She asks her agent to send this month's invoice for a client to an invoicing service. The agent tries to send the client's whole file.

| What the agent tried to send | Aidos |
|---|---|
| Name, email, NIF (Spanish tax and VAT number) | ✅ sent: an invoice needs them |
| Bank account (IBAN) | ❓ asks Maria: sent once, because she said yes |
| Card number | ❌ blocked: an invoice doesn't need it |
| "Javier was on **baja médica** (Spanish for sick leave) for two weeks" | 🔒 that phrase is withheld: health data |

**B. Amir is moving to Berlin, Germany.** His agent applies for a flat through a letting agency's agent, which asks for everything.

| What the agency asked for | Aidos |
|---|---|
| Name, email, phone | ✅ sent |
| Salary: 2,850 | ↘ sent as "over 2500": a range is enough |
| Passport | ⏸ asks Amir: only once a viewing is confirmed |
| Nationality, marital status, a disability | ❌ blocked: a rental application doesn't need them |

Afterwards, both can open the page, see **who got what**, and press **Ask to delete**: Aidos writes a GDPR erasure request (Articles 17 and 19), with the one-month deadline, for them to read and send.

## How it decides

Aidos does not guess, and an AI does not decide for you. In order:

1. **Your own rules** always win. Say "always" once and it becomes a rule you can read and delete (`data/rules.json`).
2. **Who is asking.** A recipient that doesn't say who it is and how to reach it gets nothing personal.
3. **What the purpose needs.** Open, editable *purpose profiles* (`profiles/*.json`) say what an invoice, a rental application, a delivery… actually needs, what can be sent as a range, and what is never needed.
4. **Anything else: you decide.** If nobody answers in 60 seconds, nothing is sent (fail-closed).

Detection is deterministic: real checksums for IBANs, cards and national IDs, field names, and words for health and other special categories. Country packs add national tax, VAT and ID numbers, each with its real check: `gr.js` (Greece: ΑΦΜ and EL VAT, ΑΜΚΑ), `es.js` (Spain: NIF, NIE, ES VAT), `de.js` (Germany: Steuer-ID, USt-IdNr). Anyone can write one for their country.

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

- Aidos sees what passes through it. It can't see what the recipient does afterwards; that's why the erasure request asks the recipient to inform everyone it shared the data with (GDPR Article 19).
- Word lists miss things. That's why anything unclear goes to you, and why nothing goes out without an answer.
- The GDPR letter is a template, not legal advice.

## Project layout

```
src/
  aidos.js        the MCP proxy: starts the real server, checks every tool call
  detect.js       finds personal data (checksums, field names, words)
  packs/          country packs: tax, VAT and ID numbers (Greece, Spain, Germany)
  policy.js       decides allow / ask / block / send as a range, and why
  history.js      who got what (masked values only)
  gdpr.js         the erasure request
  dashboard.js    the local page for questions and history
profiles/         what each purpose needs (invoicing, rental application)
demo/             pretend services and the two stories
test/             node:test, no dependencies
docs/             architecture, how to write profiles and country packs
```

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md), [docs/architecture.md](docs/architecture.md) and [docs/profiles-and-packs.md](docs/profiles-and-packs.md). To report a security problem, see [SECURITY.md](SECURITY.md).

## License

[MPL-2.0](LICENSE)
