# Contributing

Thank you for helping. Aidos protects people's personal data, so it is kept small, readable and easy to check.

## Ground rules

- **No dependencies** without a strong reason. Every library is code that can be compromised; a privacy tool should be small enough to read.
- **Deterministic first.** Rules and checksums decide; a model may only suggest.
- **Fail closed.** When in doubt, nothing is sent.
- **Never store or log real values.** History and logs use masked values only. Logs go to stderr; stdout belongs to the MCP protocol.

## Getting started

```bash
git clone https://github.com/monkylome/aidos.git
cd aidos
npm test        # node:test, Node 20+
npm run demo    # story A
```

## Easy first contributions

- A **purpose profile** for a task you know (job application, doctor's appointment, delivery): see [docs/profiles-and-packs.md](docs/profiles-and-packs.md).
- A **country pack** for your national IDs, with checksum validation and tests.
- Words for **health and other special categories** in your language, in `TEXT_TOPICS` in `src/detect.js`.

## License of contributions

Aidos is licensed under the AGPL-3.0. By sending a pull request, you agree that your contribution is licensed under the same terms.

## Pull requests

- One change per pull request, with tests.
- Commit messages: `type(scope): what changed`, e.g. `feat(packs): add Portuguese NIF`. Types: `feat`, `fix`, `docs`, `test`, `chore`, `ci`.
- `npm test` must pass.
