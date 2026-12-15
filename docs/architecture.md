# Architecture

Aidos is an MCP proxy. It sits between an agent and the server or agent it talks to, and checks every tool call before it leaves.

```
agent ──stdin/stdout──► aidos.js ──stdin/stdout──► real MCP server
                           │
                           ├── detect.js    what personal data is in the call?
                           ├── policy.js    is it needed for this purpose? (rules → recipient → profile → ask)
                           ├── history.js   record what happened, masked
                           ├── erasure.js   deletion request: GDPR or CCPA
                           └── dashboard.js ask the user, show who got what
```

## A tool call, step by step

1. The agent sends `tools/call`. Every other message (initialize, tools/list, notifications) passes through unchanged.
2. `detect(args)` walks every value in the arguments and returns findings: type, where it is, the matching text, and how it was found.
3. `decide(finding, { profile, rules, recipient })` returns one action per finding, with a reason a person can read:
   - `allow`: needed for the purpose
   - `transform`: sent in a reduced form (an exact salary becomes a range)
   - `block`: not needed, or the recipient is unidentified
   - `ask`: the user decides on the page; no answer in time means `timeout` (not sent)
4. `apply(args, decisions)` builds what is actually sent. Withheld fields are removed; withheld phrases inside text are replaced with `[type withheld]`. The original is never changed.
5. `history.record(...)` appends one line per finding to `data/history.jsonl`, with masked values only.
6. The modified call goes to the real server. If anything was withheld, Aidos adds a note to the server's answer, telling the agent what was not sent and asking it not to send it another way.

If anything in this path throws, the call is answered with an error and does not go out (fail-closed).

## Decisions, in order of authority

| Step | Source | Example |
|---|---|---|
| 1 | The user's rules, `data/rules.json` | "Always send my IBAN to InvoiceHub" |
| 2 | The recipient's identity, from the config | No name or contact → nothing personal |
| 3 | The purpose profile for the place, `profiles/<purpose>[.<jurisdiction>].json` | In San Francisco, a landlord may not ask about immigration status |
| 4 | The user, on the page | Not covered → ask; no answer → not sent |

## Data on disk

All in `data/` (or `AIDOS_DATA`), never committed:

| File | What |
|---|---|
| `history.jsonl` | one JSON line per finding: when, recipient, type, masked value, action, reason |
| `rules.json` | the user's "always" answers |
| `token` | the secret in the page link (file mode 600) |
| `dashboard-url.txt` | the page link, to open or bookmark |

## Configuration

One config file per protected server:

```json
{
  "recipient": { "name": "InvoiceHub", "contact": "privacy@invoicehub.example", "purpose": "invoicing", "jurisdiction": "EU-ES" },
  "server": { "command": "node", "args": ["invoicing-server.js"] },
  "user": { "name": "Maria García", "email": "maria@example.com" },
  "dashboardPort": 4747,
  "askTimeoutSeconds": 60
}
```

`jurisdiction` says where the recipient is. It picks the local profile (`US-CA-SF` tries `.us-ca-sf`, then `.us-ca`, then `.us`, then the general profile) and the deletion request (`US-CA…` → CCPA, otherwise GDPR).

Environment variables: `AIDOS_DATA` (data folder), `AIDOS_PORT`, `AIDOS_LAN=1` (page reachable on the local network), `AIDOS_ASK_TIMEOUT` (seconds), `AIDOS_CONFIG`.

## Known gaps

- The user's name for the erasure request comes from the config of the running instance; with several configs sharing one data folder, it should come from one user file.
- Only stdio servers are supported. Remote (HTTP) MCP servers are next.
- Detection of free-text topics is a word list. A small local model will suggest, never decide.
