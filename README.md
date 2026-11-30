<div align="center">

# HisabBol

### Your shop. Your language. Your voice.

**बोलो। पक्का करो। हिसाब रखो।**

Voice-first digital bookkeeping for India's neighbourhood shops.

**V7.4 · Hackathon prototype · English / हिन्दी / मराठी · Docker · No AI API keys**

[Live demo](https://hisabbol.onrender.com/) · [Source code](https://github.com/abhijeet-ray/HisabBol)

[Quick start](#quick-start) · [Try the product](#try-the-product) · [Architecture](#architecture) · [Testing](#testing) · [Limitations](#limitations)

</div>

## 🌐 Live demo

**[Launch HisabBol V7.4](https://hisabbol.onrender.com/)**

Try the working prototype directly in your browser — no installation, account or AI API key required. For the best voice experience, use Chrome or Edge, allow microphone access and select your preferred language. Typed commands are available if speech recognition is unavailable.

| Resource | Link |
| --- | --- |
| Live application | [hisabbol.onrender.com](https://hisabbol.onrender.com/) |
| Public source code | [github.com/abhijeet-ray/HisabBol](https://github.com/abhijeet-ray/HisabBol) |

> **Hosted demo notice:** The free Render instance may sleep after inactivity, so the first request may take around a minute. Its SQLite storage is ephemeral; records can reset when the service sleeps, restarts or redeploys. The public demo uses shared fictional data, not private user accounts. Please do not enter real customer information or financial records. For persistent local storage and repeatable evaluation, use the Docker setup below.

## Why HisabBol?

Kirana shopkeepers frequently extend credit (*udhaar*) to regular customers. During busy hours, writing entries into a paper notebook, finding previous transactions and calculating outstanding balances can interrupt service and lead to disputes.

HisabBol lets a shopkeeper speak naturally, review the understood details, confirm the entry and return to serving customers. The ledger is updated only after explicit approval. The product is designed around Indian shop workflows, regional language accessibility and financial trust rather than complex accounting forms.

## Quick start

Use this local Docker setup for persistent storage and independent evaluation. The public demo above is optional.

**Requirements:** Docker Desktop (Windows/macOS) or Docker Engine with the Compose plugin (Linux). The first build needs internet access to download the Python image and Python packages.

From the root of this repository (the directory containing `docker-compose.yml`):

```bash
docker compose up --build
```

Open **[http://localhost:8000](http://localhost:8000)** in Chrome or Edge. No `.env` file, API key, external database account, Node.js or separate Python installation is needed when running with Docker.

| URL | Purpose |
| --- | --- |
| [localhost:8000](http://localhost:8000) | Main application |
| [localhost:8000/sandbox/](http://localhost:8000/sandbox/) | Separate, resettable practice ledger |
| [localhost:8000/docs](http://localhost:8000/docs) | Interactive FastAPI documentation |
| [localhost:8000/api/health](http://localhost:8000/api/health) | Health check |

Both ledgers start with fictional sample customers and historical transactions. To stop the application, press Ctrl+C and run `docker compose down`. The named `ledger_data` volume preserves the data. Do **not** use `down -v` unless you intentionally want to delete the project's ledger. Use the same Compose project name on subsequent runs.

If you already ran a previous version with `-p hisabbol-v7`, use `docker compose -p hisabbol-v7 up --build` and the corresponding `down` command to retain that volume. Stop any existing container using port 8000 first.

## Try the product

1. Open **Try HisabBol → Open isolated demo** to experiment without changing the main ledger. Reset sample data from the practice workspace if necessary.
2. Choose a language in Voice Settings. Tap the microphone, allow browser permission and speak, or type the same command in the embedded assistant.
3. Review the customer, transaction type and amount. Confirm by tapping the approval button or giving a supported, clear spoken confirmation.
4. Inspect the updated ledger and download the transaction receipt. Tap the microphone again to start the next transaction; no manual reset is required.

### A conversation, not a form

| Speaker | Example |
| --- | --- |
| Shopkeeper | Udhaar likh do |
| HisabBol | Whose account? |
| Shopkeeper | Ramesh |
| HisabBol | How much? |
| Shopkeeper | 350 |
| HisabBol | Confirm ₹350 credit for Ramesh Sharma? |
| Shopkeeper | Haan |

The exact response language depends on your preferences. No financial entry is committed until confirmation. In hands-free mode, use a more explicit approval such as `Haan pakka karo`, or tap Confirm. The example describes a supported workflow; it is not a prerecorded result.

### Essential commands

All 12 built-in examples execute the real application workflow. Start with fresh practice data for repeatable results, and resolve or cancel pending drafts before moving to unrelated commands.

| Task | Speak or type |
| --- | --- |
| Credit | `Ramesh ko 300 rupaye udhaar likh do` |
| Repayment | `Receive 500 rupees from Sita` |
| Hindi | `रमेश को ढाई सौ रुपये उधार दो` |
| Marathi | `रमेशने दोनशे रुपये परत दिले` |
| Balance | `Ramesh ka kitna baaki hai?` |
| Daily summary | `Aaj ka hisab batao` |
| Pending payments | `Show pending payments` |
| Guided entry | `Udhaar likh do` |
| Similar names | `Amit ne 500 rupaye diye` |
| New customer | `Add new customer Rahul Verma` |
| Payment promise | `Ramesh will pay 500 tomorrow` |
| Daily closing | `Aaj ka hisab band karo` |

For a stronger demonstration, follow a draft with `Nahi, 450 kar do` to correct the amount before approval. After confirming, try `Usne abhi 200 wapas bhi diye` to demonstrate supported customer-context follow-ups. See the [judge walkthrough](docs/DEMO.md) for expected results and safety checks.

## What makes HisabBol different?

| Capability | What the prototype does |
| --- | --- |
| **HisabFlow** | Guided local intent parsing, customer/amount clarification, spoken-number support and supported conversational follow-ups. |
| **Khata Live** | Optional hands-free listening; pauses while the assistant speaks. Tap-to-speak and typed input remain available. |
| **HisabLock** | Confirmation-only financial writes, integer-paise amounts, idempotent confirmation, credit-limit overrides and overpayment protection. |
| **HisabLearn** | Customer aliases and fuzzy name suggestions that require verification. Conflicting speech alternatives require review. |
| **HisabUndo** | Linked reversal entries preserve an auditable history instead of deleting transactions. |
| **HisabIQ / HisabCare** | 7- and 30-day reports, collection priorities, credit-limit alerts, payment promises and daily closing summaries calculated from SQLite. |
| **Accessible interface** | Embedded voice panel, Simple and Pro modes, light/dark themes, common Hindi/English/Marathi UI labels and guided onboarding. |
| **Data ownership** | CSV export, downloadable HTML receipts (print/save as PDF), text closing reports and validated JSON backup/restore. |
| **Judge experience** | 12 executable examples, guided sequences, database integrity checks and a separate resettable practice ledger. |

Payment promises do not count as actual repayments. WhatsApp reminders are message drafts that the user reviews and sends manually; they are not automated messaging or payments.

## Architecture

```mermaid
flowchart TD
    A[Shopkeeper speaks or types] --> B[Browser speech recognition / text input]
    B --> C[Local intent and customer matching]
    C --> D{Details clear?}
    D -->|No| E[Ask one clarification]
    E --> C
    D -->|Read-only question| F[Query ledger]
    D -->|Financial transaction| G[Validated draft]
    G --> H{Explicit confirmation?}
    H -->|No| I[Edit or cancel]
    I --> G
    H -->|Yes| J[Atomic ledger write]
    J --> K[(SQLite)]
    K --> F
    F --> L[Visual and spoken response]
    J --> L
```

**Stack:** HTML, CSS, vanilla JavaScript, Python 3.12, FastAPI, SQLAlchemy, SQLite, Docker Compose, browser Web Speech interfaces.

No LLM, paid speech service, cloud database or model download is required. The browser's speech recognition may use a network-based service; this is a key-free prototype, not a guarantee of fully offline speech.

All currency arithmetic is performed in integer paise. The parser proposes intent and values; the financial API independently validates and commits them. Drafts expire after 15 minutes. The main and practice ledgers are stored in separate database files. See [technical documentation](docs/ARCHITECTURE.md) for API boundaries, storage and dependency details.

## Testing

The release was rechecked while preparing this repository documentation:

| Verification | Result |
| --- | --- |
| Python backend test methods | 18/18 passed |
| Generated multilingual transcript cases | 130 cases (50 English, 50 Hindi/Hinglish, 30 Marathi) |
| Amount fixtures | 30 cases |
| Unsafe or ambiguous utterances | 22 cases |
| Speech-alternative comparisons | 10 cases |
| Node conversation harness | All 12 advertised examples and 20 consecutive workflows passed |
| JavaScript syntax and key-free HTTP startup | Passed |

The case counts above are fixtures inside the automated suites, not additional independent test methods or real-user accuracy measurements. The Node harness uses DOM and speech-recognition doubles with a real backend. It is not a live microphone or visual browser test. The team has reported that V7.4 works on their laptop; a clean-clone Docker test on a second device is still recommended before submission.

To reproduce the tests locally (Python and Node.js are needed only for development):

```bash
python -m pip install -r requirements-dev.txt
python -m unittest discover -s tests -v
```

See [testing instructions](docs/TESTING.md) for the full JavaScript syntax checks, disposable-server harness and manual acceptance checklist. Do not run the harness against an actual business ledger.

## Impact and launch plan

Our proposed first pilot is **20 neighbourhood shops over four weeks**. Recruit through local kirana networks, conduct short onboarding sessions, compare representative paper-ledger tasks with HisabBol and use shopkeeper feedback to improve recognition and workflow accessibility.

| Metric | Pilot target (not achieved results) |
| --- | ---: |
| Successful transaction completion | At least 90% |
| Accuracy of confirmed financial records | At least 98% |
| Reduction in transaction recording time | 50% |

Measure correction rates, voice recognition failures and weekly active usage alongside these targets. A production version would require verified regional-language performance, authentication, privacy protections and an appropriate deployment model.

## Limitations

- The prototype is designed for a single fictional shop. No authentication, production tenant isolation or encryption at rest is implemented. Do not enter real customer data or expose it as a secure financial service.
- Recognition quality, available voices, microphone permission and network requirements vary by browser and operating system. The local rule-based parser supports tested patterns, not unrestricted conversation.
- Hindi, English and Marathi are supported in common UI controls and prompts; some legacy labels and errors remain English.
- Separate practice and main databases are not per-visitor accounts. Both ledgers are shared by visitors to the public instance.
- The free hosted demo does not provide durable SQLite storage. Local Docker uses a persistent named volume; these are separate deployments.
- No measured voice accuracy, user-study outcomes or production security claims are made.

## Repository guide

```text
app.py                    FastAPI, local parser, ledger and persistence
static/                   HTML, CSS and JavaScript interface
  app.js                  Core dashboard and assistant workflows
  smart.js                Customer profiles, localization, receipts and promises
  live.js                 Guided conversation, hands-free and business reports
  voice-flow.js           Shared voice-flow helpers
  examples.js             Executable demo library
  index.html / style.css  Interface and responsive styling
tests/                    Python regression and Node conversation tests
Dockerfile                Python application container
docker-compose.yml        Port 8000, health check, persistent volume
.env.example              Optional local database path
requirements*.txt         Runtime and development dependencies
docs/                     Architecture, demo, testing and submission guidance
```

Additional documentation: [architecture](docs/ARCHITECTURE.md) · [judge walkthrough](docs/DEMO.md) · [testing](docs/TESTING.md) · [submission checklist](docs/SUBMISSION.md).

---

**HisabBol — built for the everyday realities of neighbourhood businesses.**
