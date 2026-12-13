# Development progress

## V8.1 · Finale Experience

Candidate work is uncommitted on `v8-finale-experience`, based on the verified RC.1 commit. The dashboard and browser voice diagnostics were refined and Docker startup now reads the supplied port. [Deployment setup and manual voice checks](V8.1-FINALE-EXPERIENCE.md)

## Phase 8A · V8.0.0-rc.1

Phase 7 was checkpointed at `25498393baed89578458eac1b9a87599e6532444`. The feature-frozen candidate passed 38 Python tests, seven syntax checks, the full integrated Node and Chrome workflows, and both Docker demo modes with an entry and receipt restored after recreation. The finale's starting balances and core script matched the documented figures on a disposable ledger. Phase 8A remains uncommitted for review. [Release notes](V8-RELEASE-NOTES.md) · [Finale handoff](FINALE-DEMO.md) · [Phase 8B gates](FINALE-CHECKLIST.md)

## Phase 7 · HisabIQ spoken briefings

Phase 6 was checkpointed at `369f1f97a4d91e2eedf432832dda54237c45f38d`. Phase 7 adds a dated read-only briefing and focused business topics, integrates them in Insights and the assistant, and retains pending reviews during reporting. [Commands and accounting definitions](HISABIQ.md)

38 Python tests and seven JavaScript syntax checks passed. The Node harness checked 12 briefing transcripts and 20 consecutive workflows. Browser, financial race, and isolated Docker checks passed. Phase 7 remains uncommitted for review. [Verification](TEST-REPORT.md#phase-7--hisabiq-business-briefings)

## Phase 6 · Hisab Pocket

Phase 5 was checkpointed at `b4b85f97b126d78387efd993f5a1c1c281dcbee0`. Phase 6 improves narrow navigation, assistant access, touch controls and financial review focus. Physical phone, mobile microphone and screen reader validation remain pending. [Phone testing instructions](HISAB-POCKET.md)

Phase 6 passed 35 Python methods, seven JavaScript syntax checks, the full conversation harness, both financial races and isolated Docker health. Chrome passed six requested widths plus landscape, including keyboard and accessibility-tree checks. The working tree is ready for owner review. [Verification details](TEST-REPORT.md#phase-6--hisab-pocket)

## Phase 5 · System dictation and voice evaluation

Phase 4 was checkpointed at `92be8ca2a87a6f378eea5718786fb044aaf296d7`. Phase 5 adds editable text insertion, input switching that preserves pending drafts, and explicit on-card approval for external text. Wispr Flow is registered as installed on the Windows host. Live dictation and acoustic measurements are pending. [Manual check](WISPR-FLOW.md) · [Benchmark protocol](VOICE-BENCHMARK.md)

35 Python tests and seven syntax checks passed. The Node harness, financial races, Chrome text insertion and keyboard interaction, local API health, isolated Docker build and health also passed. Pip is absent from the installed container runtime, and the Python inventory audit reported no known advisories. Phase 5 is uncommitted for review. [Verification](TEST-REPORT.md#phase-5--dictation-compatibility)

## Phase 4 · HisabSecure

Phase 3B is checkpointed at `381dc4ffc3b5d807666ea6c5b184c32fc1ff027f`. Phase 4 separates public and local fictional demo configuration, gates administrative routes and adds request and browser protections. [Deployment and maintenance guide](HISABSECURE.md)

Verification passed three targeted security methods and all 33 Python methods, seven JavaScript syntax checks, Node and headless Chrome regressions, and both Compose modes and persistence. The pinned application dependency scan reported no known advisories. The image Python inventory flagged six distinct advisories for bundled pip, and Docker Scout required sign-in for the full-image scan. Phase 4 is uncommitted for review. [Test and scan evidence](TEST-REPORT.md#phase-4-hisabsecure)

## Phase 3B · Natural conversation

Phase 3A is checkpointed at `24295a15c2a0497a44a3a35c6a2e562f4d28342c`. Phase 3B adds selected English, Hindi, Hinglish and Marathi follow-ups, precise amount correction and handling for combined requests. [Finale commands and safety demonstrations](HISABFLOW.md#phase-3b--finale-transcript-examples)

Verification passed 30 Python methods, seven JavaScript syntax checks, the natural conversation simulation, 20 consecutive workflows, 12 library examples, two Chrome viewports, both financial races and isolated Docker persistence. Phase 3B is ready for owner review in the working tree. [Test evidence](TEST-REPORT.md#phase-3b-natural-conversation)

## Phase 3A · HisabFlow voice recovery

Phase 2B was checkpointed at `057de47c18e44aa4025cd960b707f01c0d835746`. Phase 3A adds bounded recognition, comparison and playback, conservative transcript review, typed recovery and same-operation retries. [Lifecycle details](HISABFLOW.md)

Phase 3A verification passed 28 Python methods, seven JavaScript syntax checks, the simulated recovery cases, 20 consecutive simulated workflows, 12 examples, two financial races, two Chrome viewports, and isolated Docker health and persistence. Phase 3A remains in the working tree for owner review. [Test evidence](TEST-REPORT.md#phase-3a-voice-reliability)

## December 9, 2026 · Phase 2B stabilization

Preserved Phase 2B on `v8-bharat-edition` at the Phase 2A checkpoint `56494cd`. Recreated the pinned Python 3.12.14 environment and ran loopback checks with approved process permissions. The restricted process reproduced the startup stall in bare Windows asyncio.

Fixed the standalone test import order so the disposable database is selected before app import, and supplied browser Web Crypto to the Node simulation. Extended existing tests to check legacy backup handling and prove that a stale approval refreshes the review without posting. The rerun passed all seven Phase 2B methods, all 28 Python methods, all seven JavaScript syntax checks, the Node and Chrome smoke checks, and isolated Docker build, health, conversation and persistence checks. Phase 2B remains uncommitted and awaits owner approval. [Commands and results](TEST-REPORT.md#phase-2b-stabilization-rerun--december-9-2026)

## December 9, 2026 · Phase 2B HisabGuard write integrity

Phase 2A was checkpointed first at `56494cd37a9e7585797b4e514d2aa815d2ffa0dd` (`feat: implement HisabGuard financial safety validation`). Phase 2B changes are now implemented locally on `v8-bharat-edition`; this phase remains uncommitted, unpushed, unmerged and undeployed.

| Files | Completed work |
|---|---|
| `app.py` | Required action IDs for draft creation and correction; same-key retry results and payload conflict checks; account review revisions required at confirmation; atomic stale-review check and post; stable receipt retry responses; correction replacement transaction; backup format 7 plus v6 migration. |
| `static/app.js`, `static/live.js` | Generate IDs for transaction and correction actions, retry network-failed create calls with the same ID, send the reviewed revision, display the fresh review on stale approval, and correct an existing draft atomically. |
| `tests/test_phase2b.py`, existing test files | Added seven Phase 2B HTTP regression methods and updated older callers for required IDs and revisions. |
| `docs/HISABGUARD.md`, `docs/V8-ROADMAP.md`, `docs/TEST-REPORT.md`, `CHANGELOG.md` | Record contract, migration behavior, implementation status, verification evidence and the still-open release gate. |

**Executed checks.** Python AST syntax passed for `app.py` and 10 Python test files. `node --check` passed for all JavaScript under `static/` and `tests/`. Direct-function smoke runs on isolated temporary databases passed stale-review rejection, immutable confirmation retry, same-key concurrent creation (5 callers, one draft ID), intentional duplicate IDs, correction retry and conflicting-key rejection, over-balance correction rollback, confirmation/correction serialization, v7 backup validation, and v6 migration.

**Blocked checks.** The Python 3.13 global environment’s Starlette/AnyIO TestClient stalls during event-loop setup before the first HTTP request reaches test code. A targeted Phase 2B run and full discovery attempt did not complete, so no suite pass count is claimed. Docker Desktop denied access to its Linux engine named pipe; image build, container, health and persistence checks were not run. Chrome and Edge binaries exist, but the browser harness needs the local API smoke server, which could not start in this Python event-loop environment. Physical microphone, phone, screen-reader and actual Wispr Flow checks remain unverified.

**Next action.** Re-run the complete Python, conversation, browser and Docker checks in the documented Python 3.12 + Docker environment. Phase 2B remains under review until that regression gate completes; no Phase 3 work has begun.

## December 9, 2026 · Phase 2A HisabGuard

Implemented on top of the Phase 1 checkpoint `c1f34157b19bdfebd17d4100152b89aa4b635f55`. Six new HTTP/conversation acceptance cases first failed on the checkpoint, including three cases that posted incorrect financial entries. The cases now pass against an isolated fictional ledger.

| Files | Completed work |
|---|---|
| `app.py` | Added reviewed-kind conflict checking at confirm, quantity-aware currency parsing, and date-aware interpretation/amount clarification. |
| `static/voice-flow.js`, `static/app.js`, `static/live.js` | Bound kind-specific approvals to the draft, checked all recognition alternatives, preserved the draft on conflict, clarified unsupported dates, and required a fresh review to record today. |
| `tests/test_hisabguard.py`, `tests/test_voice_flow.js`, `tests/check_viewports.js` | Added direct parser/server, full conversation, cancellation, and visible browser date-choice coverage. |
| `docs/HISABGUARD.md`, `docs/V8-ROADMAP.md`, `docs/TEST-REPORT.md`, `CHANGELOG.md` | Recorded implemented behavior, verified demo steps and remaining scope. |

**Verification.** 21 Python methods passed; original fixture groups passed; six new baseline failures now pass. The Node simulation, 20 consecutive workflows, 12 examples, 2 financial races, local health, 2 browser viewports, and rendered date-choice/review/cancel passed. JavaScript syntax and Compose validation passed. [Test report](TEST-REPORT.md)

**Verification.** Final AnyIO 4.14.2 clean install and Python 3.12 discovery passed: 21 methods. The final Docker image built, passed health and the Node harness, and preserved the fictional 12,550-paise entry and receipt through container recreation. Its unique network, container and test volume were removed after verification. Compose configuration and JavaScript checks passed.

**Remaining.** Full dependency/image scanner output, physical microphone, phone, screen-reader, and actual Wispr Flow tests remain unavailable. Existing review staleness, operation-level idempotency, authentication, restore controls, and multi-tenant isolation remain out of scope.

**Checkpoint state.** Phase 2A was committed at `56494cd` before Phase 2B began. Current Phase 2B status is recorded at the top of this file.

## December 8, 2026 · Phase 1 foundation

Foundation changes are ready for owner review on `v8-bharat-edition`. Development started with zero tracked or untracked changes and zero commits of divergence from local `main` at `89b330b2511f06f8636cdfd5fcb8702ba10e5d4d`. The recorded origin points to abhijeet-ray/HisabBol. Work remained local and unstaged.

| Files | Completed work |
|---|---|
| `AGENTS.md`, `docs/V8-ROADMAP.md` | Recorded enduring development rules, approved phase sequence, and proposed HisabGuard, HisabFlow and demo acceptance cases. |
| `docs/TECHNICAL-AUDIT.md`, `docs/TEST-REPORT.md`, `docs/PROGRESS.md`, `CHANGELOG.md` | Preserved historical findings and distinguished executed Phase 1 results, unresolved gates, release notes and next action. |
| `tests/test_examples.py`, `tests/test_ledger.py` | Explicit UTF-8 read and process-wide cleanup for engines shared by all seven test modules. Existing assertions and TestClient scopes retained. |
| `requirements.txt`, `requirements-dev.txt` | Selected and verified an exact Python 3.12 dependency set after advisory review. |
| `tests/baseline_smoke.py`, `tests/check_viewports.js` | Made the earlier one-off races and browser checks repeatable against an owned local server with temporary data. |

**Results.** 18 Python methods passed under Windows legacy encoding with empty temporary storage after exit. The nested fixture groups, six baseline JS syntax checks, Node harness, two races, two headless viewport checks, local health, and Compose parsing passed. The new viewport helper also passed syntax validation. [Commands, measurements and warnings](TEST-REPORT.md)

**Decisions.** Keep the existing application code and UI. Continue using the current working HTTPX test client for this baseline and track its deprecation. Use fictional data until merchant isolation, restore authorization and recovery are demonstrated.

**Pending gates.** Docker Desktop's Linux daemon was unavailable. Image build, startup and disposable volume restart remain pending. Physical microphone, physical mobile, screen reader, actual Wispr Flow and full dependency/image scan are outstanding. Local branch separation does not itself isolate database files.

**Next action.** Owner review of the Phase 1 diff and approval of Phase 2. Begin the proposed HisabGuard work with kind-aware approvals and explicit clarification for quantities and dates, followed by stale-review handling and idempotency regression coverage. No Phase 2 implementation has begun.
## V9 Phase 1 · HisabCore candidate

Implemented in an isolated V8.1 source copy with the recoverable pre-V9 snapshot beside it. Original Git checkout and release tags preserved. Both existing Docker demos, LAN HTTP and Android wireless reverse restored. Native candidate is independently available on loopback 8031. Physical voice and venue rehearsal remain open before a Phase 2 decision. See [HisabCore](HISABCORE-V9.md).
## V9 Phase 2 · Conversation candidate

The Phase 1 snapshot and all original runtimes remain available. The isolated Phase 2 source and native preview use port 8032 and separate fictional databases. See [Phase 2 handoff](HISABCORE-V9-PHASE2.md).
The owner physically verified the built-in microphone and typed fallback on Android at localhost:8032.
## V9 Phase 3

The isolated Phase 3 preview is verified on port 8033. Phase 2 remains available on 8032 and its source was snapshotted. Android microphone, financial review and cancellation were confirmed by the owner. See [Phase 3 handoff](FINALE-V9-PHASE3.md).
## V9 Signature Edition

Presentation-only candidate on port 8034. Phase 3 and all prior runtimes remain available. Owner confirmed Android microphone review and cancellation. See [Signature handoff](SIGNATURE-V9.md).
## V9 Intelligent Trust

Owner preview runs on isolated 8035. Prior containers, databases and releases were preserved. The original native launchers recovered stopped previews on 8031 through 8034. See [Intelligent Trust](INTELLIGENT-TRUST-V9.md).
## Intelligent Trust Depth Pass

Native preview on 8036 with a separate fictional database and Android mapping. The prior Intelligent Trust candidate remains untouched. See [Depth Pass](INTELLIGENT-TRUST-DEPTH.md).
## V9 reference-based preview

Isolated candidate on 8038 for owner visual approval. The unchanged 8036 Depth Pass is the functional baseline. 8037 and earlier demos remain separate. See [Reference Preview](REFERENCE-PREVIEW-V9.md).
## V9 Fluid Depth

Isolated 8039 preview verified on laptop and paired Android. The 8038 source was snapshotted and its runtime remains available. Owner reported responsive scrolling and confirmed the microphone/review/cancel flow. See [Fluid Depth](FLUID-DEPTH-V9.md).
## V9 Final audit

Approved 8039 source snapshotted. Isolated 8040 candidate validated through rendered, financial, conversation and transcript suites. [Audit](FINAL-PRODUCT-AUDIT.md)

## V9 final micro-polish

Port 8041 uses a separate fictional database and the existing paired Android connection. The 8040 and 8039 fallbacks are preserved. Review remains with the owner.

## V9 Grand Finale

The 69-file 8041 snapshot is preserved. The isolated 8042 preview uses a separate fictional database. GitHub main remains at 89b330b with earlier source. The V9 archive is prepared for owner approval.

## HisabPulse

HisabPulse is isolated on 8043, with separate fictional storage. The approved 8041 and finale 8042 previews remain available. Both code and the active database were checked for inventory and itemized sales. No related tables or data bindings were found, so product sales, restock calculations and budget ordering remain blocked pending the existing inventory source.

## HisabLoop MVP

Isolated preview 8044 uses its own SQLite database. Ports 8041, 8042 and 8043 remained healthy. The MVP supports one catalogue product per credit sale. Cash and multi-item sales, catalogue edits, purchasing and commerce-aware backup are outside this preview. The local legacy backup and restore routes refuse to operate on a workspace with itemized sale drafts or entries.

## Intelligent Business Decision Engine

Advisor preview 8045 runs with its own fictional database. Ports 8041 through 8044 remained healthy. Merchants can open HisabPlan or HisabRecover in Insights, or ask a supported spoken or typed question. No supplier or customer contact and no price forecasting.

## HisabProof

HisabProof is isolated on 8046 with a separate fictional ledger. Advisor port 8045 remains the fallback. Voice and typed proof share the existing Insights and assistant surfaces. Checks cover one product per turn and are not persisted. Historical movements outside the ledger are unavailable.

## Final submission reliability

Submission candidate 8047 is isolated with its own fictional database. Prior candidates remain in place. New hands-free orchestration was deferred because the owner reported inaccurate transcription during physical use.

## 8049 acceptance

The owner approved the key-free 8049 source after the Android stock question returned 24 biscuit packets through the actual microphone and browser route. Prior previews are preserved.
