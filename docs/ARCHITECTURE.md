# Technical architecture

## Runtime and dependencies

The FastAPI process serves the HTML/CSS/JavaScript frontend and same-origin JSON endpoints. No external frontend bundle service, paid AI provider or third-party database is needed. Docker uses `python:3.12-slim`, installs the runtime packages in `requirements.txt`, and binds Uvicorn to `0.0.0.0:8000`. Compose publishes port 8000 and checks `/api/health`.

| Dependency | Function | Failure / cost response |
| --- | --- | --- |
| Browser Web Speech recognition | Transcribes microphone input in the selected locale | Retry, review the transcript or type; browser support and internet access vary. |
| Browser speech synthesis | Reads replies aloud | Visual replies remain usable; mute or choose an available regional language. |
| Local Python parser | Normalization, amount extraction, intent and customer matching | Ask for missing fields, suggest names, use quick entry. No token fees. |
| FastAPI / SQLAlchemy / SQLite | Ledger API and persistence | Local process and disk required; backup/restore and health checks support recovery. |
| Docker / Python package registry | Builds the runtime image | Initial downloads need connectivity; cached builds may work when registries are unavailable. |

Native startup defaults to `hisabbol-v8-demo.db` and Compose uses `/data/hisabbol-v8-demo.db` in its project-specific `ledger_data` volume. Practice uses a companion SQLite file. Compose binds to loopback by default. See [deployment settings and maintenance](HISABSECURE.md).

## Financial write boundary

1. Recognition or manual input provides text. Low confidence or conflicting financial interpretations require review. The read-only comparison endpoint does not write to the ledger.
2. The local parser normalizes digits and supported spoken amounts, determines intent and resolves customer candidates. Uncertain names and incomplete fields require clarification. Browser alternatives are not guaranteed correct even when they agree.
3. `POST /api/drafts` creates a pending credit or repayment draft (positive integer paise; supported range ₹0.01–₹10,00,000) and requires an operation ID. A retry with the same ID and same action terms returns the same draft; different terms return a conflict. A draft is not a ledger entry.
4. `POST /api/drafts/{id}/confirm` requires explicit approval, the reviewed transaction kind and the account revision displayed in the draft. The backend checks the current revision, balance, draft state/expiry and credit-limit approval inside the SQLite write transaction. Stale review returns a fresh draft for review. Repeated confirmation returns the immutable original receipt. Similar separate purchases are warned about, not universally blocked.
5. Confirmed entries retain balance snapshots for receipts. Pending amount edits use an atomic replacement endpoint and action ID. Corrections of committed entries use linked opposite entries with double-reversal protection. Older seed entries may not have captured receipt snapshots.
6. Payment promises are separate records; changing promise status does not record a payment. Closing reports are summaries, not permanent accounting locks. Reporting uses IST and treats reversals as adjustments to their original category.

## API overview

All paths are relative to `http://localhost:8000`. The corresponding practice endpoints are prefixed with `/sandbox`. Interactive schema routes are disabled in the demo.

| Method and path | Role |
| --- | --- |
| GET `/api/health`, `/api/config` | Startup and dependency status |
| GET `/api/dashboard` | Ledger totals, customers and history |
| POST `/api/interpret`, `/api/amount` | Read-only parsing and amount clarification |
| POST `/api/voice/compare` | Compare alternative transcriptions without recording entries |
| POST `/api/drafts` | Create pending draft with operation ID |
| POST `/api/drafts/{id}/confirm`, `/api/drafts/{id}/cancel` | Confirm with review revision or cancel draft |
| POST `/api/drafts/{id}/correct` | Atomically replace pending draft amount with an operation ID |
| POST `/api/reverse/{entry_id}` | Request reversal (requires later confirmation) |
| POST `/api/customers`, `/api/customers/{id}/profile` | Customer creation, aliases and credit limit |
| POST `/api/promises`, `/api/promises/{id}/close` | Create and update payment promises |
| GET `/api/receipts/{id}` | Receipt data |
| GET `/api/closing`, `/api/care` | Closing report and collection alerts |
| GET `/api/backup`, POST `/api/restore` | Validated workspace backup/restore (authorized local maintenance) |
| GET `/api/evaluation` | Ledger diagnostics (authorized local maintenance) |
| POST `/sandbox/api/reset-sandbox` | Authorized local practice-only reset |

## Storage model

The SQLite tables cover customers, entries, drafts, operation IDs, reversal requests and links, customer credit limits, promises and receipt balance snapshots. Backups use `hisabbol-7`, include operation records only for saved transactions, and exclude unsaved drafts; restore also accepts `hisabbol-6`. Restore replaces the selected workspace, so export a backup first. Separate database files provide demo isolation, not authentication or tenant-level security.

## Production boundary

This is a hackathon prototype. Authentication, authorization, per-tenant isolation, encryption, durable production backup policies and measured real-world recognition performance remain future work. Keep real financial and personal records out of the demo. Browser speech can rely on remote recognition infrastructure even without a developer API key.
