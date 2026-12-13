# HisabBol development instructions

HisabBol helps Indian kirana shopkeepers and neighbourhood businesses keep a trustworthy multilingual khata. Design for a shopkeeper who must hear or read exactly whose balance will change, by how much, and why. The finale uses fictional records only.

## Code and boundaries

- Preserve FastAPI, SQLAlchemy Core, SQLite, vanilla HTML/CSS/JavaScript, and key-free Docker startup. Keep the forest-green and ivory dashboard, embedded voice assistant, Simple and Professional modes, and light and dark themes.
- `app.py` owns the HTTP API, database selection, local parser, and financial transactions. `static/` contains the dashboard, voice helpers, conversation logic, localization, and examples. Check script order in `static/index.html` before changing shared functions. `tests/` holds regression checks. `docs/` holds architecture, demo, audit, test results, roadmap, and phase progress.
- Speech recognition and language interpretation may propose transactions but must never independently authorize financial writes. Typed commands and external dictation follow the same review boundary. Uncertain identity, amount, intent, or effective date requires clarification. Conflicting alternatives or approval wording must leave the ledger untouched.
- Represent money as integer paise throughout storage and posting. A credit increases outstanding. A repayment reduces it. Validate amount, available balance, credit limit and override, and draft state at commit. Require the applicable review and explicit confirmation before posting. Preserve atomic entries and receipts, repeat-confirm safety, and linked reversals. A promise does not move money.
- Treat demo routing as practice-data selection only. Real merchant use requires authenticated shop-scoped access, restricted recoverable restore, and attributable administrative actions. Protect backups, secrets, and financial data. Never point a test, reset, or restore at a merchant ledger or the public service.

## Working agreement and definition of done

1. Verify branch, HEAD, status, and expected base. Work on `v8-bharat-edition` for this development sequence. Stop and report unexpected changes. Preserve existing work. Use small reviewable diffs.
2. Implement only the owner-approved phase. Keep the stable branch and deployment intact. No destructive Git operations, automatic push, merge, deployment, stack replacement, mandatory paid provider, or overwriting merchant records.
3. Use fresh fictional databases for tests. For manual V8 runs set `HISABBOL_DB_PATH` to a dedicated V8 directory before startup. For Compose use a distinct project name and verify its volume and port before running alongside V7.4.
4. Run relevant commands in [the test report](docs/TEST-REPORT.md). Exercise the normal entry point and adverse financial outcomes. Record command, environment, outcome, and unavailable checks. Distinguish transcript, simulated browser, rendered browser, and physical-device evidence.
5. Before ending a phase, inspect the diff, verify scope and results, and update progress, test report, changelog, and affected documentation. Label proposals separately from implemented behavior. Record blockers, including failed or unavailable release gates, and await owner approval for the next phase.
