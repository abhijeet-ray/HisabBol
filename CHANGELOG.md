# Changelog

## V8.1 · Finale Experience candidate

- Refined financial cards, sidebar navigation and the embedded assistant with the finale palette. Added a mobile mic shortcut and localized recovery guidance.
- Enabled Render-style Docker port binding and documented a separate, disposable public HTTPS demo setup.

## V8.0.0-rc.1 · Bharat Edition

- Prepared the fictional-data release candidate under feature freeze.
- Verified the cross-module correction retry, briefing context, cancellation, reversal and receipt workflow.
- Verified both Docker demo modes, maintenance token non-disclosure and receipt persistence. Added the finale script, release notes and Phase 8B checklist.

## Phase 7 · HisabIQ spoken briefings

- Added dated, read-only daily and focused business reports with shared visual and spoken values in English, Hindi and Marathi.
- Distinguished recorded repayments, open promises and reconciled aged credit. Kept pending reviews visible while reporting.
- Kept the public dashboard's recent-history limit out of closing and ageing calculations.

## Phase 6 · Hisab Pocket

- Wrapped narrow navigation and added a mobile shortcut to the embedded voice assistant.
- Added labeled review terms, warning descriptions and keyboard focus for clarification, review, save, cancellation and settings dismissal.
- Extended rendered browser coverage to narrow and landscape viewports, both themes, keyboard approval and stale review.

## Phase 5 · System dictation

- Added a focusable, editable multiline command field for typing, pasting and system dictation, with guidance in English, Hindi and Marathi.
- Preserved unsent text and pending reviews when switching input methods. Command submission opens a review, and submitted approval text directs the user to the review’s Confirm control.
- Removed pip from the Docker runtime after installing the existing pinned packages. Documented manual Wispr Flow and physical voice evaluation.

## Phase 4 · HisabSecure

- Default to shared fictional public mode. Require explicit local mode and a server-side bearer token for backup, restore, diagnostics and practice reset.
- Add request size and upload limits, concurrent request protection, browser security headers and a distinct V8 database filename.
- Remove browser bulk export and administrative controls, and show a localized fictional-demo indicator.

## Phase 3B · Natural conversation

- Added bounded pronoun follow-up patterns, mixed-script aliases with Marathi grammatical suffixes, and more regional repayment wording.
- Added explicit old-to-new amount corrections to pending reviews and a separate-transaction prompt for combined requests. Spoken customer corrections ask for cancellation and fresh review.

## Phase 3A · HisabFlow voice recovery

- Bound recognition, transcript comparison and playback. Restore typed input after interruption and preserve pending reviews.
- Require transcript review for unknown confidence and conflicting approval phrases. Reuse the draft operation ID after an interrupted request with the same terms.

## Phase 2B · HisabGuard write integrity · implemented locally, verification incomplete

### Added

- Required operation IDs for draft creation and correction, with stable same-action retries, payload conflict detection, and unique IDs for separate transactions.
- Required reviewed account revisions on confirmation; stale reviews return a structured fresh draft for renewed approval.
- Atomic amount correction that replaces a pending draft once, including concurrent confirm-versus-correct serialization.
- Immutable receipt responses for repeated confirmation and v7 backups with v6 restore compatibility.
- Regression cases for races, retries, correction rollback, stale balance and limit review, and workspace data separation.

### Verification status

- Direct isolated backend checks passed for stale review, immutable receipt, concurrent same-key creation, intentional duplicate IDs, correction idempotency/conflict, and backup format validation/migration.
- Full HTTP suite, browser interaction and Docker checks remain unverified because the available host’s TestClient/asyncio startup stalls and Docker Desktop’s Linux engine pipe is unavailable. See [test report](docs/TEST-REPORT.md).

## Phase 2A · HisabGuard financial safety · in progress

### Fixed

- Kind-specific approval text now has to agree with the pending transaction. Conflicting recognition alternatives leave the draft open for review.
- Recognized quantity units no longer become rupee amounts. An explicitly priced command can identify the stated rupee amount.
- Unsupported financial dates now require a deliberate choice to create a new transaction for today or cancel.

### Added

- Regression coverage for approval conflicts, quantity/price phrases, effective dates, and the rendered date choice.
- Server-side check that a supplied reviewed transaction kind agrees with the persisted draft.
- Phase 2A behavior and verified demonstration notes in the HisabGuard guide.

### Limitations

- Reviewed-kind metadata does not identify or authenticate the approving operator.
- At the Phase 2A checkpoint, stale review, operation-level idempotency, atomic draft replacement, merchant isolation, and restore authorization remained open. Phase 2B addresses the first three; merchant isolation and restore authorization remain open.

## V8 Bharat Edition · development in progress

### Added

- Repository development instructions, phased roadmap, audit evidence, test report and phase progress.
- A disposable loopback smoke runner for financial concurrency, conversation simulation and optional Chrome viewport checks.

### Fixed

- Multilingual fixture decoding now explicitly uses UTF-8.
- Shared test database engines are disposed before removing the temporary directory at process shutdown. Existing TestClient context managers close request lifespans before fixture teardown.

### Security and dependencies

- Pinned the Python 3.12 runtime and development dependency versions. The tested FastAPI 0.136.3 / Starlette 1.3.1 pair addresses the audited Starlette FileResponse advisory.

### Open limitations

- Merchant identity, isolation, administrative restore controls and the proposed HisabGuard changes remain open. Use fictional data for the finale.
- Docker runtime/persistence, physical speech, mobile accessibility, actual Wispr Flow, and a full dependency/image scan remain unverified. [Test report](docs/TEST-REPORT.md)

## V7.4 · stable shortlisted baseline

Commit `89b330b2511f06f8636cdfd5fcb8702ba10e5d4d` identifies the audited application. It includes a multilingual voice and typed ledger, draft review, integer-paise posting, reversals, receipts, payment promises, closing reports, practice data and both dashboard modes. [Baseline audit](docs/TECHNICAL-AUDIT.md)
## V9 Phase 1 · HisabCore

- Guarded repayment direction, currency, and negated financial instructions before proposing a draft.
- Tightened contextual balance and dated report routing and improved rupee clarification.
- Added the isolated public-mode native Windows launcher and transcript and review regressions. See [HisabCore](docs/HISABCORE-V9.md).
## V9 Phase 2

- Added checked personal-balance and transaction follow-ups, safer context switching, and additional cancellation phrases.
- Accepted validated whole-thousand amounts such as 2k and routed more read-only queries to HisabIQ.
- Added a separate native preview on 8032. See [the Phase 2 handoff](docs/HISABCORE-V9-PHASE2.md).
## V9 Phase 3 · Finale preview

- Refined the dashboard, embedded assistant, financial review and responsive navigation in both themes.
- Preserved application logic and added isolated preview instructions. See [Phase 3](docs/FINALE-V9-PHASE3.md).
## V9 Signature Edition

- Refined the khata layout, circular microphone and draft review in a separate presentation candidate.
- Preserved Phase 3 and its UI and financial behavior. See [Signature Edition](docs/SIGNATURE-V9.md).
## V9 Intelligent Trust

- Added an isolated navy and lime presentation candidate at 8035 with a mobile-first voice surface and review sheet.
- Preserved the engine and earlier candidates. See [the preview handoff](docs/INTELLIGENT-TRUST-V9.md).
## Intelligent Trust Depth Pass

- Refined balance, microphone, review and floating dock surfaces on isolated port 8036.
- Preserved the existing layout and financial behavior. See [the Depth Pass handoff](docs/INTELLIGENT-TRUST-DEPTH.md).
## V9 reference-based preview

- Reintroduced the large real voice orb and on-demand conversation in an isolated preview based on the Depth Pass.
- Retained the original data, financial workflows and safeguards. See [Reference Preview](docs/REFERENCE-PREVIEW-V9.md).
## V9 Fluid Depth

- Applied shared materials, typography and interactive surfaces across the application and completed receipts.
- Kept Fluid Depth isolated on 8039 and preserved the reference-based candidate. See [Fluid Depth](docs/FLUID-DEPTH-V9.md).
## V9 Final audit

- Refined the isolated 8040 mobile dock and moved it out of the viewport during editable focus.
- Added a rendered control inventory and end-to-end audit cases. See [Final Product Audit](docs/FINAL-PRODUCT-AUDIT.md).

## V9 final micro-polish

The isolated V9 micro-polish preview refines mobile dock spacing and material and explains why Minimize stays open when typed text is unsent.

## V9 Grand Finale

Finale candidate preserves the approved Fluid Depth layout, reduces mobile glass opacity by 6.3 percentage points, and clarifies the localized Minimize feedback.

## HisabPulse

HisabPulse extends Insights and the existing business briefing with overdue promise review and ledger-based follow-up priorities. Sales and stock questions explain the missing data.

## HisabLoop MVP

HisabLoop adds a persistent fictional catalogue, single-product credit sales, combined stock and account review, and itemized HisabPulse reporting.

## Intelligent Business Decision Engine

Added deterministic budget planning, conditional collection guidance and read-only payment, sale and budget simulations to HisabPulse.

## HisabProof

HisabProof adds read-only physical stock checks with session-only count correction and explanations of recorded customer balances, item sales and reversals.

## Final submission reliability

Submission reliability pass waits for asynchronous playback cancellation before starting the microphone, and refreshes Inventory when opened. Tap-to-speak and editable transcripts remain the demo path.

## Stock question repair

Named packet-stock questions read the matching catalogue product. A short stock question without a product name shows current catalogue stock.
