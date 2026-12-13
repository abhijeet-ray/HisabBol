# HisabBol V8.0.0-rc.1 — Bharat Edition

Engineering handoff for fictional-data rehearsal. The application is under feature freeze, pending owner review and Phase 8B physical evaluation.

## Changes since V7.4

| Area | V7.4 prototype | V8 candidate |
| --- | --- | --- |
| Ledger | Reviewed drafts, integer paise, receipts and linked reversals | Account revisions, immutable repeat-confirmation totals, operation IDs and atomic amount correction |
| Conversation | Local multilingual parsing, contextual phrases and hands-free speech | Recognition, comparison and playback watchdogs, typed recovery, conservative confidence and additional closed conversational patterns |
| Demo deployment | Separate local databases with exposed administrative operations | Default public fictional mode, server-authorized local maintenance, request bounds, browser headers and a dedicated V8 database name |
| Input | Browser speech and typed input | Editable multiline system dictation input with separate review approval |
| Interface | Embedded assistant, Simple and Pro modes, light and dark themes | Narrow navigation, reachable assistant controls, labeled reviews and explicit keyboard focus |
| Reporting | HisabCare, payment promises, reporting and closing | A consistent IST snapshot for matching spoken and visible briefings, with repayments separated from promises and aged credit |

The existing [hosted V7.4 prototype](https://hisabbol.onrender.com/) remains separate from this locally tested candidate.

## Evidence and limitations

- **Implemented and automatically exercised:** ledger safety, correction and retry behavior, read-only briefings, local/public administration policy, editable text insertion, viewport and keyboard workflows, browser accessibility-tree labels, and persistence in an isolated Docker project. [Final test results](TEST-REPORT.md)
- **Physically unverified:** browser microphone accuracy, installed Wispr Flow capture, shop noise, physical smartphones, screen-reader speech, and shopkeeper feedback. Headless text insertion and simulated callbacks establish application behavior only. [Phase 8B gates](FINALE-CHECKLIST.md)
- **Public demonstration:** visitors share fictional records within each workspace. The main and practice databases are separate files. Merchant authentication and production tenant isolation are pending.
- **Privacy and operations:** browser recognition may depend on an external speech service. Keep personal and real financial records out. Use a dedicated Compose project and restrict local maintenance. The pinned-package scan does not establish OS or full-image security. Runtime pip is removed after install, while build-time package installation and base-image contents remain outside that mitigation.
- **Deployment risk:** local persistence relies on retaining the same named project volume. Public hosting durability remains separately unverified for V8. Browser voice may be unavailable in the venue, so rehearse the typed fallback.

## Engineering handoff

The Phase 7 checkpoint is `25498393baed89578458eac1b9a87599e6532444`. Phase 8A adds release documentation, updates the version shown in the browser, and adds focused integration verification. Start and retain the local finale ledger using the [PowerShell procedure](FINALE-DEMO.md#start-and-verify). Use the [architecture guide](ARCHITECTURE.md) for implementation boundaries and the [roadmap](V8-ROADMAP.md) for merchant-pilot prerequisites.

**Recommendation:** approve this candidate for controlled fictional-data rehearsal subject to review. Decide the finale voice path after Phase 8B and keep typed fallback available. Production or real customer records require merchant security, privacy and operational acceptance.
