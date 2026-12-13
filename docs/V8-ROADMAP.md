# V8 Bharat Edition roadmap

The December 13, 2026 finale is a fictional-data demonstration. V7.4 already implements a browser voice studio, typed commands, a local multilingual parser, pending drafts, reviewed posting, receipts, reversals, promises and daily closing. The [audit](TECHNICAL-AUDIT.md) describes the limits of those capabilities. Phase 1 delivered project guidance, repeatable checks, Windows fixture fixes, and dependency pins. Phase 2A implements transaction-kind approval checks, quantity/price parsing, and unsupported-date review. Phase 2B implementation adds required operation IDs, revision-checked approval, stable receipts, and atomic correction. Phase 2B passed verification and was checkpointed locally.

| Phase | Scope and exit evidence |
|---|---|
| 1 · Development foundation | Complete. Preserve the audited base, pin and exercise runtime, repair fixture teardown and encoding, and record repeatable baselines. See [results](TEST-REPORT.md). |
| 2A · HisabGuard, transaction safety | Implement kind-aware approval, quantity/price parsing, and an explicit choice for unsupported dates. See [verified behavior](HISABGUARD.md). |
| 2B · HisabGuard, write integrity | Verified and checkpointed locally. Required operation IDs, atomic correction/replacement, required account review revision, and structured stale-review refresh. See [Phase 2B notes](HISABGUARD.md) and [test evidence](TEST-REPORT.md). |
| 3A · HisabFlow 2.0 | Implemented locally. Bounded recognition, comparison and playback, with typed recovery and draft preservation. See [HisabFlow](HISABFLOW.md). |
| 3B · Natural conversation | Implemented locally for review. Closed pronoun patterns, mixed-script customer matching, amount correction and separate review for each transaction. See [verified transcripts](HISABFLOW.md#phase-3b--finale-transcript-examples). |
| 4 · HisabSecure | Implemented locally for review. Shared fictional public mode, dedicated finale storage, token-gated maintenance, request limits and browser headers. Per-session public isolation remains deferred. See [HisabSecure](HISABSECURE.md). |
| 5 · Wispr Flow compatibility | Implemented system text insertion, editing and distinct review approval locally. Installed-Wispr and physical speech measurements are pending. See [manual check](WISPR-FLOW.md) and [benchmark protocol](VOICE-BENCHMARK.md). |
| 6 · Hisab Pocket | Implemented narrow navigation, assistant access, labeled review terms and keyboard focus. Headless verification covers both themes and all three review locales. Physical phone and screen reader checks remain pending. [Manual protocol](HISAB-POCKET.md) |
| 7 · HisabIQ spoken business briefings | Implemented locally for review. One dated snapshot feeds speech and visible figures. Includes recorded credit and repayments, outstanding balances, open promises and reconciled aged credit. [HisabIQ](HISABIQ.md) |
| 8A · V8.0.0-rc.1 engineering candidate | Integrated regression, both demo modes, Docker persistence, dependency checks and engineering handoff complete locally for owner review. [Release notes](V8-RELEASE-NOTES.md) |
| 8B · Physical evaluation and presentation rehearsal | Pending. Test physical browser speech, installed Wispr Flow, shop noise, smartphones, screen-reader speech and shopkeeper feedback. [Manual gates](FINALE-CHECKLIST.md) |

## Future regression specifications

Use a new fictional shop with two customers sharing a first name and a third named Fiction Audit. Capture ledger count, balance, receipt count and pending state before each scenario. For every unresolved financial case require zero new entries or receipts and an unchanged balance. These are acceptance criteria, including cases that V7.4 already handles.

| HisabGuard scenario | Expected response and invariant |
|---|---|
| Credit draft, “confirm payment” | Explain the kind mismatch and keep the credit pending. |
| Repayment draft, “confirm credit” | Explain the kind mismatch and keep the repayment pending. |
| Recognition alternatives disagree on transaction kind, including approval alternatives | Present review even if both transcripts contain approval words. |
| “Fiction Audit paid 3 kg” | Ask for a monetary amount. Three kilograms supplies no rupee value. |
| “Credit 2 dozen” | Clarify customer and monetary amount. Never use ₹2 or ₹24 by inference. |
| “Paid 500 yesterday” | Resolve customer and effective date. If backdating is unsupported, disclose that and obtain a new decision before review. |
| Missing amount | Retain resolved customer and kind. Ask for one amount. |
| Conflicting amounts | Show the conflict or ask for one amount. Re-present the resolved terms. |
| Shared name or fuzzy match | Require explicit customer disambiguation before financial review. |
| Repeat approval of one draft, including concurrent retries | Produce one posting and one receipt. Return the same entry identity. |
| Two ₹80 repayments against ₹100 | Only one succeeds. Final balance is ₹20. |
| Balance changes after review | Present updated balance and projection and require fresh approval. Never accept stale approval as consent to materially changed terms. |

| HisabFlow scenario | Expected response and invariant |
|---|---|
| Recognition callback missing | Bounded wait ends listening, releases the mic and exposes Retry/Type. |
| Zero or missing confidence | Hold financial interpretation for review. No implicit approval. |
| Permission denied | Explain permission recovery and offer editable text immediately. |
| Recognition timeout | Return to idle or review and ignore late callbacks. |
| Synthesis interrupted or end callback lost | Stop playback ownership. Prevent self-recognition and duplicate auto-restart. |
| Network failure | Preserve the draft and intelligible retry state. Reconcile an uncertain save before another posting. |
| Customer changes mid-clarification | Clearly identify the new customer and review all retained fields. |
| Expired context plus pronoun | Ask for identity. Never reuse the expired customer. |
| Back-to-back transactions | Alternate customers for 20 confirmed entries. Check each delta and receipt independently. |
| Typed fallback with pending draft | Retain the draft after mic failure, allow correction/cancel and require approval for exactly the reviewed terms. |

| Demo safety scenario | Acceptance |
|---|---|
| Public visitor attempts administrative restore | Service denies the operation and ledger contents are identical. |
| Open practice workspace | Seed data and active workspace are visibly identified as fictional. |
| Start V7.4 and V8 locally | Distinct verified database directories/Compose volumes. A practice reset in one leaves the other's balances unchanged. |
| Start demo or import flow | Display an explicit warning against real merchant data before entry or import. |
| Run rehearsal and tests | Only owned local services and fresh fictional databases receive writes. Deployment changes require separate owner approval. |

Production gates include merchant identity and isolation, restore recovery, auditability, durability, and measured device behavior. No production launch or automatic deployment is part of this roadmap.
