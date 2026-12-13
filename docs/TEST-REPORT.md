# Test report and verification

## V8.1 · Finale Experience

December 10, 2026. Python 3.12.14 and the existing pinned environment passed `pip check`. All 38 Python methods and seven JavaScript syntax checks passed. The disposable smoke runner passed both financial races, 20 consecutive workflows, 12 library examples, and 12 briefing transcripts. Simulated insecure context, unsupported capability, permission denial, no usable mic, speech-service network error and interruption preserved the pending draft and ledger.

Headless Chrome passed 320, 360, 390, 430, 768 and 1280 CSS pixels and 640×360 landscape, with keyboard and accessibility-tree checks, both themes and English, Hindi and Marathi reviews. It also checked the dock mic target, preservation of unsent text when the dock mic is pressed, and that the dock leaves its fixed position during review. Review contrast was 14.32:1 in light and 12.10:1 in dark. Desktop, mobile overview and mobile review screenshots came from this run.

Isolated Docker builds returned healthy, fictional, key-free public mode at the default container port 8000 and at `PORT=10000`. The final localized image repeated the Render-style port, health and maintenance-denial checks. The existing RC.1 container remained healthy. Render deployment, a real HTTPS URL, physical phones, the system keyboard, and live microphone behaviour remain pending. [Deployment and manual acceptance](V8.1-FINALE-EXPERIENCE.md)

## Phase 8A · V8.0.0-rc.1 release candidate

December 9, 2026. Windows Python 3.12.14 with the repository pins passed `pip check`. Local loopback, browser and container checks ran with approved process permissions. Every ledger used fictional data.

| Check | Observed result |
| --- | --- |
| `python -B -m unittest discover -s tests -v` | **38 passed, 0 failures or errors.** Financial approval, idempotency, repayment limits, reversals, backup/restore and administrative restrictions were included. |
| `node --check` on all static and test scripts | **7 passed.** |
| `python -B tests/baseline_smoke.py --chrome 'C:\Program Files\Google\Chrome\Application\chrome.exe'` | **20 consecutive simulated workflows, 12 demo examples, 12 briefing transcripts and both financial races passed.** Health, six requested widths and landscape, three review locales, both themes, Simple and Professional views, keyboard and accessibility-tree checks passed. |
| New Node integration assertions in the smoke runner | A lost amount-correction response reused one operation and replacement draft. A briefing preserved the reviewed draft and later customer context. Cancellation led to a fresh action. The reversal offset the entry and preserved the original receipt's balance snapshots. Existing coverage verified stale approval, duplicate submission, and fallback after microphone interruption. |
| Core finale calculation check on fresh practice data | Six seeded balances matched the script. The ₹450 credit, ₹200 repayment and ₹35 credit produced ₹935 recorded credits, ₹700 repayments and ₹9,085 outstanding on the seed date. The practice backup was format 7. |
| `docker compose config --quiet` and `docker compose -p hb8a-f9d4cab3 build` | Passed. Exact candidate image ID `sha256:50630f7ff7c7409ba11d17441b9acadc08c192b5a8cd7be9cc1c63d8248ba7b2`. Both modes started without external keys and passed health. Public admin routes returned 403 in both workspaces and a fictional review posted. Local anonymous backup was blocked, authorized format 7 backup and full Node smoke passed, and no token appeared in tested responses, assets or captured logs. A 12,550-paise entry and original receipt survived container recreation. The dedicated test volume was retained. |
| `pip-audit` 2.10.1 with `-r requirements-dev.txt --no-deps --disable-pip --timeout 6` and the final container Python inventory | No known advisories reported against either audited inventory. Pip was absent from the installed container runtime. OS and full-image scanning remain incomplete. The earlier Scout run required sign-in. |

Reviewed the tracked changes from V7.4 and checked common credential patterns and tracked sensitive artifact names. No secrets, exported ledgers or database files were found in the reviewed changes. The token checks are scoped to tested responses and logs. These checks do not establish production security.

Python discovery used a 60-second watchdog and browser smoke used a 100-second watchdog. The browser and Node checks do not measure acoustic accuracy, system dictation, smartphone behaviour or screen-reader speech. See the [Phase 8B handoff](FINALE-CHECKLIST.md#physical-release-gates).

## Phase 7 · HisabIQ business briefings

December 9, 2026. Python 3.12.14 with the repository pins passed `pip check`. Tests used disposable fictional databases and approved loopback access.

| Check | Observed result |
| --- | --- |
| `python -B -m unittest discover -s tests -p test_phase7.py -v` | Three passed. Checked exact totals, customer counts, highest balance, due versus future promises, recorded versus promised amounts, empty data, reconciled aged credit, pending draft preservation, workspace separation, and the IST midnight boundary with more than 200 entries in public mode. |
| `python -B -m unittest discover -s tests -v` | 38 passed, 0 failures or errors. |
| `node --check` on the seven static and test scripts | All seven passed. |
| `python -B tests/baseline_smoke.py` | Passed 12 briefing transcripts, localized reports, simulated spoken/visual amount comparison, playback interruption, unchanged pending review and ledger, 20 consecutive workflows, all 12 library examples, health and both financial races. |
| `python -B tests/baseline_smoke.py --chrome 'C:\Program Files\Google\Chrome\Application\chrome.exe'` | Passed six viewports plus landscape, prior keyboard and dictation checks, and the rendered dated briefing and stop-speech control at narrow width. |
| `docker compose config --quiet` and `docker compose -p hb7-78432e49 build` | Passed. Isolated image startup, local health, briefing response and the complete Node harness passed. The container and network were removed, and the dedicated fictional volume was retained. |

Test commands used bounded watchdogs. Spoken values were checked through simulated synthesis and browser-visible text. Physical microphone recognition, playback quality, and shop-noise performance remain unmeasured.

## Phase 6 · Hisab Pocket

December 9, 2026. The pinned Python 3.12.14 environment passed `pip check`. Tests used temporary fictional ledgers and approved loopback permissions.

| Check | Observed result |
| --- | --- |
| Pre-change headless survey | Document fit all six widths. At 320 and 360 CSS pixels, bottom navigation measured 348 pixels wide inside 284- and 324-pixel containers. |
| `python -B tests/baseline_smoke.py --chrome 'C:\Program Files\Google\Chrome\Application\chrome.exe'` | Headless Chrome passed at 320, 360, 390, 430, 768 and 1280 CSS pixels, plus 640×360 landscape. Document and navigation fit. Tested mobile navigation, dark Simple mode, Professional mode, settings dismissal and 44-pixel-or-larger review actions. |
| Browser accessibility and financial interaction | The Chrome accessibility tree exposed the review heading with customer, kind, amount and balances. Keyboard Tab/Enter submitted explicit approval. A stale review focused refreshed terms without posting. Fresh approval produced one matching entry. Clarification, cancellation, successful posting, and settings dismissal restored the expected focus. Tested English, Hindi and Marathi headings and the preserved multiline field. |
| Contrast and motion | Measured review text against its background at 12.84:1 in light and 12.38:1 in dark. Exercised navigation and focus with reduced motion enabled. This was a focused review contrast check. |
| `python -B -m unittest discover -s tests -v` and `node --check` on static/test scripts | **35 Python passed, 0 failures or errors. 7 JavaScript syntax checks passed.** |
| Node and local smoke | Voice recovery, dictation, stale approval, 20 consecutive workflows, 12 examples, both financial races and local health passed. |
| `docker compose config --quiet` and `docker compose -p hb6-a8e153d2 build` | Isolated image build, loopback HTTP health and Node conversation harness passed. The test container and network were removed and its fictional volume retained. |

Browser checks used bounded process watchdogs and captured fictional desktop and mobile screenshots. Headless Chrome did not exercise a physical phone, system on-screen keyboard, mobile microphone or screen reader speech. See the [manual phone checks](HISAB-POCKET.md#manual-phone-checks).

## Phase 5 · Dictation compatibility

December 9, 2026. Python 3.12.14 and the existing pinned requirement set passed `pip check`. Local runs used temporary fictional databases and approved loopback permissions.

| Command | Observed result |
| --- | --- |
| `python -B -m unittest discover -s tests -p test_phase5.py -v` | 2 passed. Covered six normalization cases and verified the generated maintenance token was absent from config responses and browser assets in both modes. |
| `python -B -m unittest discover -s tests -v` | 35 passed, 0 failures or errors, including financial and administrative safeguards. |
| `node --check` for all scripts under `static/` and `tests/` | 7 passed. |
| `python -B tests/baseline_smoke.py` | Local health, both financial races, simulated external text editing, mic switching, duplicate submission protection, voice recovery, 20 consecutive workflows and all 12 library examples passed. |
| `python -B tests/baseline_smoke.py --chrome 'C:\Program Files\Google\Chrome\Application\chrome.exe'` | Both viewports and rendered date review passed. Chrome text insertion, editing, Enter, preserved unsent text, and explicit confirmation produced exactly one matching entry. |
| Eight fixed utterances from the [benchmark](VOICE-BENCHMARK.md) submitted as text to a disposable local TestClient | All eight matched their expected interpretation or clarification. No acoustic measurements were taken. |
| `docker compose config --quiet` and `docker compose -p hb5-c4b1ba69 build` | Passed. Isolated container health and the complete Node conversation harness passed. The maintenance token was absent from captured application logs during authorized maintenance calls. The disposable volume was retained after container and network cleanup. |

Python test processes used 45- and 60-second watchdogs, and each smoke run used a 90-second watchdog. Windows Start Menu registration confirmed Wispr Flow is installed. Actual dictation insertion by the installed app, physical browser recognition, quiet/noise accuracy, and latency measurements remain pending.

### Runtime pip decision

Phase 4 reported PYSEC-2026-1795, PYSEC-2026-1796, PYSEC-2026-2875, PYSEC-2026-2876, PYSEC-2026-196 and PYSEC-2026-3721 against the bundled pip 25.0.1. The reported first fixes range from 25.3 to 26.2. Phase 5 keeps the current installer for the build and uninstalls pip in the same build step that installs the pinned dependencies. Starting HisabBol does not use a package installer. Build-time installer and base-image contents are outside this mitigation. [Upstream pip changelog](https://pip.pypa.io/en/stable/news/)

The rebuilt container passed an import probe confirming `pip` is absent from the installed runtime. An `importlib.metadata` inventory of the built image, scanned with pip-audit 2.10.1 (`-r <inventory> --no-deps --disable-pip --timeout 6`), returned no known advisories for the installed Python packages. A full-image and OS package scan remains incomplete.

## Phase 4 HisabSecure

Verified December 9, 2026 with Windows Python 3.12.14 and the existing dependency pins. `python -m pip check` passed. The HTTP and Docker runs used disposable fictional data and approved local process permissions.

| Command or check | Observed result |
| --- | --- |
| `python -B -m unittest discover -s tests -p test_phase4.py -v` | 3 passed. Public backup, restore, diagnostics and reset were denied on both workspaces, including with the correct token. Local missing and wrong tokens were denied. Request size and browser header checks passed. Rejected requests preserved ledger records. |
| `python -B -m unittest discover -s tests -v` | 33 passed, 0 failures or errors. Includes authorized v6/v7 compatibility and a successful practice reset that preserved the main ledger. |
| `node --check` on all static and test JavaScript | 7 passed. |
| `python -B tests/baseline_smoke.py --chrome 'C:\Program Files\Google\Chrome\Application\chrome.exe'` | Health, both financial races, 20 simulated workflows, 12 examples, voice recovery and two headless Chrome viewports passed with the security headers in place. |
| `docker compose config --quiet` and `docker compose -p hb4-0f5fec1a build` | Passed. Both modes started and returned HTTP health. Public backup returned 403 despite a token. The authorized local Node harness passed. A fictional 12,550-paise entry and original receipt survived container recreation. Test container and network were removed. The dedicated fictional volume was retained. |

Python test entry points ran with process watchdogs of 45 seconds for targeted tests, 60 seconds for discovery and 90 seconds for browser smoke.

### Dependency and image checks

- `pip-audit` 2.10.1, using its default PyPI advisory service with `-r requirements-dev.txt --no-deps --disable-pip --timeout 6`, reported no known advisories for the pinned application and test packages.
- Docker Scout 1.28.0 required Docker account sign-in, so the OS package and full-image advisory scan could not complete.
- The fallback ran `python -m pip list --format=freeze` inside the tested image with networking disabled, then audited that list with pip-audit 2.10.1. It reported 12 rows for six unique advisories against the base image's `pip 25.0.1`: PYSEC-2026-1795, PYSEC-2026-1796, PYSEC-2026-2875, PYSEC-2026-2876, PYSEC-2026-196 and PYSEC-2026-3721. The scanner listed fixes from pip 25.3 through 26.2. Application pins and the base package were left unchanged. The image inventory scan covered Python packages only.

## Phase 3B natural conversation

CPython 3.12.14 with the existing dependency pins passed `pip check`. The test runner used approved Windows loopback permissions and fictional temporary databases. Python probes used a 90-second process watchdog for the final run.

| Command | Observed result |
| --- | --- |
| `python -B -m unittest discover -s tests -p test_phase3b.py -v` | 2 methods passed covering 12 natural transcripts and 9 unsafe or ambiguous transcripts. Backup tables and pending draft counts stayed identical during interpretation. |
| `python -B tests/baseline_smoke.py` | Phase 3B simulation passed unsafe input, exact old-amount checks, atomic replacement, rejection of the superseded draft, customer-change guidance, and context switching. Local health and both financial races passed. |
| `python -B -m unittest discover -s tests -v` | 30 passed, 0 failures or errors, including all seven Phase 2B methods. |
| `node --check` on all static and test JavaScript | 7 passed. |
| `python -B tests/baseline_smoke.py --chrome 'C:\Program Files\Google\Chrome\Application\chrome.exe'` | Passed both headless viewports, rendered date and review checks, Phase 3A recovery, 20 simulated workflows and all 12 existing library examples. |
| `docker compose config --quiet` and `docker compose -p hb3b-final-a4611664 build` | Passed. Isolated loopback health, Node harness and a 12,550-paise entry and receipt survived container recreation. The test container and network were removed, with the fictional volume retained. |

A direct probe of the Phase 3A checkpoint requested a customer for the English and Marathi pronoun repayments and for “Uska balance batao.” It asked for an amount on “Sita Patilने don she रुपये परत दिले” and returned no correction for “Amount 500 nahi, 300 hai.” The Phase 3B HTTP and Node tests cover the new outcomes. Physical microphone accuracy remains unmeasured.

## Phase 3A voice reliability

Windows CPython 3.12.14 used the repository's pinned `requirements-dev.txt`; `python -m pip check` passed. Loopback and Docker ran with approved local process permissions using fictional databases.

| Command | Observed result |
|---|---|
| `python -B tests/baseline_smoke.py` | Passed targeted simulated callbacks for recognition and playback timeouts, comparison timeout, late results, interruption, permission denial, unknown confidence, conflicting alternatives, cancellation and backgrounding. Typed correction preserved the ledger, expired context required clarification, stale review required fresh approval after mic recovery, and a lost create response reused the same operation ID. |
| `python -B -m unittest discover -s tests -v` | 28 passed, 0 failures or errors. Starlette emitted its existing HTTPX deprecation warning. |
| `node --check` for every JavaScript file in `static/` and `tests/` | 7 passed. |
| `python -B tests/baseline_smoke.py --chrome 'C:\Program Files\Google\Chrome\Application\chrome.exe'` | API health, both financial races, Chrome at 390 and 1280 CSS pixels, and rendered date review and cancellation passed. Node completed the Phase 3A cases, 20 consecutive workflows, and all 12 demonstration examples. |
| `docker compose config --quiet`, `docker compose -p hb3a-9937a78411 build` and isolated container checks | Passed image build, loopback HTTP health, `node tests/test_voice_flow.js`, and persistence of a fictional 12,550-paise transaction, its receipt and repeat-confirmation balance after recreation. Container and network were removed. The isolated test volume was retained. |

Python discovery and the smoke runner used process watchdogs of 45 and 90 seconds respectively. The Node harness requires an explicit completion marker and fails if it exits while an awaited scenario is still pending. Physical microphone, speech playback hardware and mobile interruption behavior were outside these simulated and headless checks.

## Phase 2B stabilization rerun · December 9, 2026

The restricted Windows process stalled in `asyncio.new_event_loop()`, at Proactor self-pipe socket acceptance, even with a bare Python 3.12 program. The original Python 3.13 loop probe passed with approved local process permissions. With those permissions, the pinned Python 3.12 runtime also returned HTTP 200 from both a bare FastAPI TestClient and a minimal Uvicorn loopback server. This isolates the startup failure to the restricted process environment. Docker's named pipe likewise denied restricted access and answered with engine version 29.10.1 under approved permissions.

The original temporary virtual environment was unavailable. The rerun used the same CPython 3.12.14 executable under `%USERPROFILE%\.cache\codex-runtimes\codex-primary-runtime\dependencies\python\python.exe` and recreated the environment with `-m venv .verify2b`. The virtual environment's `Scripts\python.exe` ran `-m pip install --timeout 5 --retries 0 -r requirements-dev.txt`, `-m pip list`, and `-m pip check`. No broken requirements were reported. Confirmed pins include FastAPI 0.136.3, Starlette 1.3.1, AnyIO 4.14.2, Uvicorn 0.34.0, SQLAlchemy 2.0.38, Pydantic 2.10.6 and HTTPX 0.28.1. Starlette emitted its HTTPX TestClient deprecation warning.

| Command | Observed result |
|---|---|
| Python `-B -m unittest discover -s tests -p test_phase2b.py -v` | 7 passed, 0 failures or errors. Covered stale balance and limit, receipt replay, concurrent operation retries, payload conflicts, correction rollback and races, and workspace separation. |
| Python `-B -m unittest discover -s tests -v` | 28 passed, 0 failures or errors. Format 7 round-trip passed. A format 6 payload containing a pending draft was rejected, and a valid format 6 restore removed the pending draft and initialized an empty operation table. |
| `Get-ChildItem static/*.js,tests/*.js \| ForEach-Object { node --check $_.FullName }` | 7 passed. |
| Python `-B tests/baseline_smoke.py --chrome 'C:\Program Files\Google\Chrome\Application\chrome.exe'` | API health passed. Both financial races passed. Chrome rendered at 390 and 1280 CSS pixels and passed date choice, fresh review and cancel. The Node harness passed 20 consecutive workflows, 12 examples, six HisabGuard cases and three alternative/continuous speech cases. One stale approval refreshed the review with zero ledger changes, and a separate approval posted exactly once. |
| `docker compose config --quiet` | Passed. |
| `docker compose -p hb2b-29f03949e0 build` | Passed. |
| `docker compose -p hb2b-29f03949e0 run -d --no-deps --name hb2b-29f03949e0-app -p '127.0.0.1::8000' hisabbol` | HTTP health passed. `node tests/test_voice_flow.js` passed with `HB_TEST_URL` set to the disposable loopback endpoint, including the extended stale-approval check on rerun. Container recreation preserved a 12,550-paise fictional entry, its receipt and the repeated-confirmation balance. The container and network were removed and the isolated volume was retained. |

The discovery and smoke commands above ran through Python `runpy` with `faulthandler.dump_traceback_later(..., exit=True)` watchdogs of 45 and 90 seconds respectively. The minimal TestClient and Uvicorn probes had 8- and 12-second watchdogs. Physical microphone, mobile device, screen reader and installed Wispr Flow remain unverified.

## Phase 2B verification · December 9, 2026

Environment: Windows host, global CPython 3.13.7 with FastAPI 0.115.8, Starlette 0.45.3, SQLAlchemy 2.0.38, HTTPX 0.28.1, Node 24.12.0. Temporary SQLite databases were used for direct backend checks. No public deployment or real records were accessed.

| Command/check | Observed result |
|---|---|
| Python AST parse of `app.py` and `tests/*.py` (CPython 3.13) | **11 files parsed** without syntax errors. |
| PowerShell loop over `static/*.js` and `tests/*.js` running `node --check` | **All 7 static and test JavaScript files passed syntax checking.** |
| Direct Python function smoke via `py -3.13 -B -` on a new temporary SQLite path | Passed: missing action ID and missing reviewed revision failed Pydantic validation; stale revision returned structured `review_changed` and fresh draft; repeated confirm returned the same original receipt; same correction ID returned one replacement; changed terms under that ID raised 409; v7 backup validated and v6 migrated. |
| Direct Python concurrency and backup smoke via `py -3.13 -B -` on a second temporary SQLite path | Passed: 5 concurrent same-key creates yielded one ID; two distinct operation IDs yielded distinct draft IDs; `hisabbol-7` backup validated; `hisabbol-6` restored through empty operation-table migration. |
| Direct Python rollback/race smoke via `py -3.13 -B -` on a third temporary SQLite path | Passed: over-balance repayment correction kept its source draft pending; concurrent confirmation and correction serialized with exactly one winner. |
| `py -3.13 -B -m unittest discover -s tests -p test_phase2b.py -v` | **Blocked before test body.** The first test stalled in `TestClient.__enter__` while AnyIO started the event loop. A faulthandler trace ended in Windows Proactor loop `_make_self_pipe` / `socket.accept`. The process was interrupted; 0 assertions completed. |
| `py -3.13 -B -m unittest discover -s tests -v` | Full discovery attempt did not complete; startup stalled at the first TestClient setup. No pass/fail suite totals are available. |
| `py -3.13 -B tests/baseline_smoke.py` | Local Uvicorn smoke startup also stalled during Windows Proactor event-loop creation. The process was interrupted before health/API checks. |
| `docker info --format '{{.ServerVersion}}'` | Failed: permission denied connecting to `npipe:////./pipe/dockerDesktopLinuxEngine`. Docker build, container startup, health and persistent-volume checks were not run. |
| Node conversation harness, rendered Chrome/Edge, mic, screen reader and actual Wispr Flow | Not run. The Node and browser harness require the unavailable local API server; physical speech and assistive-technology tests need a device. Chrome and Edge executables were present, but no browser test was completed. |

The direct function checks exercise application transaction functions and isolated storage but bypass FastAPI request dispatch, TestClient, rendered UI, and device behavior. They are supplemental evidence, not a replacement for the blocked HTTP regression suite. Phase 2B’s seven HTTP regression methods are present in `tests/test_phase2b.py` and remain unverified in this host. See [Phase 2B implementation notes](HISABGUARD.md).

## Phase 2A verification · December 9, 2026

Environment: isolated CPython 3.12.14 virtual environment with final requirements installed, Windows legacy encoding, Node 24, local headless Chrome, and Docker Desktop Linux. All financial tests used a fresh temporary database.

| Command/check | Observed result |
|---|---|
| Python pip install of requirements-dev.txt, then pip check | Final AnyIO 4.14.2 pin installed, no broken requirements. |
| Python unittest discovery | **21 passed**, 0 failures/errors. Includes 3 new Python test methods for unit/price extraction, dates, and server review-kind rejection. |
| Six acceptance cases against Phase 1 checkpoint | **6 failed** before the fix. Wrong-kind approvals posted 3 entries. Quantity inputs proposed monetary values. Yesterday lacked date review. |
| Six acceptance cases against Phase 2A checkout | **6 passed** in Node conversation harness. Each checks entries, receipts, balance, pending state, or clarification as applicable. |
| Existing transcript fixtures | 130 multilingual variations, 30 amount fixtures, 22 unsafe commands, and 10 alternative-signature cases passed. |
| JavaScript syntax checks | **7 passed**, including the modified viewport helper. |
| Repeatable smoke test with Chrome | Local API health, both financial races, full Node simulation, 12 examples, and 2 headless viewports passed. Rendered interface exposed date choice, produced a fresh reviewed draft after choosing today, and allowed cancellation without posting. |
| Isolated Compose config validation | Passed. |
| Docker baseline build | Passed with the final requirements and Python 3.12 slim base image in isolated Compose project hb2a-final. |
| Docker container start, health, volume recreation and conversation smoke | Passed on the final image. Health returned HTTP 200. A fictional confirmed 12,550-paise entry, receipt and balance survived stopping and recreating the container. The Node conversation harness passed against the container. The uniquely created project, network and test volume were removed after verification. |
| Physical microphone, phone, screen reader, installed Wispr Flow | Not tested. |
| Dependency scan | PyPI version metadata showed AnyIO 4.8.0 advisories fixed in 4.14.2. The pin was raised; clean install, pip check, and final Docker installation passed. No complete scanner report or artifact-level audit is claimed. |

One earlier manual parser probe encountered Windows console encoding after printing two date cases. It made no file or ledger changes. The repeatable suite ran in legacy encoding and passed. Physical microphone, phone, screen reader, and actual Wispr Flow remain unverified.

Run date: December 8, 2026. Baseline for comparison: V7.4 at `89b330b`. Environment: Windows, isolated CPython 3.12.14 virtual environment, Node 24.12.0, installed desktop Chrome in headless mode. Docker targets Python 3.12 on Linux. Windows validates the Python minor version but leaves a Linux image gate open.

## Repeat the run

Use PowerShell at the repository root. Supply a Python 3.12 executable if the Windows launcher has no 3.12 registration. The actual run used the bundled CPython executable at `$env:USERPROFILE\.cache\codex-runtimes\codex-primary-runtime\dependencies\python\python.exe`. Use a fresh directory for each run.

```powershell
$basePython = "$env:USERPROFILE\.cache\codex-runtimes\codex-primary-runtime\dependencies\python\python.exe"
$phaseDir = Join-Path ([IO.Path]::GetTempPath()) ("hb-phase1-" + [guid]::NewGuid())
& $basePython -m venv $phaseDir
$python = Join-Path $phaseDir 'Scripts\python.exe'
& $python -m pip install --disable-pip-version-check -r requirements-dev.txt
& $python -m pip check
$env:PYTHONDONTWRITEBYTECODE = '1'
$env:PYTHONUTF8 = '0'
& $python -B -m unittest discover -s tests -v
Get-ChildItem static/*.js,tests/*.js | ForEach-Object {
    node --check $_.FullName
    if ($LASTEXITCODE) { throw $_.Name }
}
& $python -B tests/baseline_smoke.py --chrome 'C:\Program Files\Google\Chrome\Application\chrome.exe'
docker compose config --quiet
docker info --format '{{.ServerVersion}}'
```

The smoke runner owns a loopback listener and both database paths in a new temporary directory. It invokes `node tests/check_viewports.js` with the browser, owned URL and temporary profile directory, then `node tests/test_voice_flow.js` with `HB_TEST_URL` set to its server. The latter resets its private practice data. Omit `--chrome` for an explicit API/concurrency/Node-only run. The viewport helper requires Node with global WebSocket support (tested on Node 24). Avoid Python optimization flags, which disable smoke assertions.

For the Windows cleanup check, set `TEMP` and `TMP` in the test shell to a newly created empty directory, run discovery as above, and assert `Get-ChildItem -Force -LiteralPath $testTemp` returns no entries after Python exits. Phase 1 also performed this check after installing from the final requirements files into a second, clean virtual environment.

## Observed results

| Evidence | Phase 0 | Phase 1 observed |
|---|---|---|
| Python backend suite | 18 methods passed only on the UTF-8 rerun, followed by a cleanup error | 18 passed, 0 failed, 0 errors under Windows legacy encoding. Final clean-install repeat took 2.980 s. Empty test temp directory verified. |
| API integration | In-process requests and local health passed | In-process FastAPI TestClient workflows ran within those same 18 methods. Fresh loopback Uvicorn health returned HTTP 200 and exactly `{"status":"ok"}`. |
| Multilingual transcripts | 130 passed | 130 passed inside one test method, comprising 50 English, 50 Hindi/Hinglish and 30 Marathi variants. |
| Amount, unsafe instructions, alternate signatures | 30 / 22 / 10 passed | 30 / 22 / 10 passed inside their fixture methods. See `tests/test_final_polish.py`. |
| Financial concurrency | 2 passed | 2 passed. Four concurrent confirmations returned 200 with one ₹100 entry. Two competing ₹80 repayments returned 200 and 409, leaving ₹20 and two total entries. |
| JavaScript syntax | 6 passed | All 6 baseline files passed, plus the new headless viewport helper (7 total). |
| Node conversation simulation | Harness passed | Harness passed its conversation regression, 3 alternative/continuous speech cases, 20 successive workflows and 12 library examples against the owned server. |
| Actual browser rendering | 2 viewports passed | Headless desktop Chrome passed at 390 and 1280 CSS px. Seeded dashboard rendered, scroll widths 375 and 1265 px, mic width 64 px at each size. |
| Physical microphone | Unverified | No trials. Acoustic accuracy, playback echo and shop noise remain unmeasured. |
| Physical mobile / assistive technology | Unverified | No physical device or screen-reader run. Headless width checks cover layout only. |
| Actual Wispr Flow | Unverified | No installed-dictation trial. Typed-input and simulated speech coverage are recorded separately. |
| Dependency compatibility | Affected Starlette 0.45.3 on the audited Python 3.13 host | Final clean install and `pip check` succeeded. Starlette emitted an HTTPX TestClient deprecation warning. The assertions ran and the warning remains visible. |
| Docker configuration | Compose parsed | `docker compose config --quiet` returned 0. |
| Docker image, container, internal health, persistence | Daemon unavailable | `docker info` failed to find the Docker Desktop Linux engine pipe. No build, container startup, in-container health or volume restart test ran. |
| Stable public service | Read-only health check passed | No live request during Phase 1. All mutation tests used local fictional data. |

### Dependency decision

The Phase 0 Python 3.13 environment contained FastAPI 0.115.8 and Starlette 0.45.3. Upstream lists Starlette 0.39.0 through 0.49.0 inclusive as affected by the file-serving advisory, with 0.49.1 the first fix. The application mounts StaticFiles. [Upstream advisory](https://github.com/Kludex/starlette/security/advisories/GHSA-7f5h-v6xp-fcq8)

The first trial pinned FastAPI 0.133.0 and Starlette 0.50.0. Discovery and smoke passed, but PyPI listed additional Starlette advisories against 0.50.0 with fixes through 1.3.1. The final trial used `python -m pip install fastapi==0.136.3 starlette==1.3.1`, then `pip check`, discovery and smoke. A separate clean install from `requirements-dev.txt` verified the files resolve. SQLAlchemy 2.0.38, Uvicorn 0.34.0, Pydantic 2.10.6 and HTTPX 0.28.1 retain the audited host's versions. Platform-specific Colorama is limited to Windows. The pins specify package versions, not artifact hashes or a base-image digest. A full dependency and image security scan remains open. [FastAPI metadata](https://pypi.org/pypi/fastapi/0.136.3/json) · [Starlette candidate metadata](https://pypi.org/pypi/starlette/0.50.0/json) · [Final Starlette metadata](https://pypi.org/pypi/starlette/1.3.1/json)

When Docker is available, select a unique Compose project, verify port 8000 is free, and verify the new volume belongs to that project. Build and start it, check health inside the container, create a fictional confirmed entry, recreate the container with the same disposable volume, and check the exact entry, receipt and balance. Leave existing projects and volumes untouched.
## V9 Phase 1 · HisabCore verification

Windows, CPython 3.12.14 in the original virtual environment, Node 24 and headless Chrome. Forty Python methods passed. JavaScript syntax, browser and keyboard checks, Node conversation and both race checks passed. The unchanged 72-label audit produced 67 exact matches and 70 after the three recorded adjudications. The 44 new labels matched, with no misleading ready proposals or parser writes in either corpus. An independent native HTTP run verified confirmation, receipt persistence and replay across a restart with a disposable fictional database. Current physical voice remains unverified. Commands, audit limitations and recovery are in [HisabCore](HISABCORE-V9.md).
## V9 Phase 2 · Conversation verification

CPython 3.12.14, Node 24 and desktop Chrome. All 41 Python methods, Node integration, headless viewport checks, concurrent approvals and repayments, speech recovery simulations, and isolated native persistence passed. The original exact score was 68/72 with the same three separately adjudicated cases. Phase 1 remained 44/44. The new development cases were 36/36 and the separate holdout was 15/16, with a safe clarification on the miss. See [Phase 2 evidence and limitations](HISABCORE-V9-PHASE2.md).
The owner also confirmed a built-in microphone briefing and a typed fallback briefing on Android Chrome at localhost:8032. The secure context, granted microphone permission and identical laptop/phone ledger were independently verified.
## V9 Phase 3 · UI regression

41 Python methods, seven JavaScript syntax checks, all four retained corpora, ten rendered widths, landscape, 200 percent equivalent layout, keyboard review and confirmation, conversation and recovery simulations, and both financial races passed. The owner confirmed physical Android microphone input, review and cancellation on port 8033. See [the Phase 3 report](FINALE-V9-PHASE3.md).
The ₹37 physical cancellation was independently verified with the same 68 entries and ₹1,285 Ramesh balance before and after. A previous matching ₹35 receipt was present during inspection and was preserved.
## V9 Signature Edition verification

All 41 Python tests, seven JavaScript syntax checks, all retained corpora and the complete isolated browser and conversation smoke suite passed. Ten widths, landscape, both themes, all three regional options, keyboard confirmation, stale review and duplicate protection passed. Android 8034 had a secure context, granted microphone permission and a matching laptop ledger. See [Signature handoff](SIGNATURE-V9.md).
## V9 Intelligent Trust verification

All 41 Python methods and seven JavaScript syntax checks passed, as did all retained transcript suites and the isolated browser, conversation, recovery and concurrency suite. Ten layouts, keyboard approval, both themes, and three interface languages passed. Chrome Android secure context and shared ledger on 8035 were verified. See [Intelligent Trust](INTELLIGENT-TRUST-V9.md).
## Intelligent Trust Depth Pass verification

41 Python tests, seven JavaScript syntax checks, all retained corpora, ten rendered widths, both themes, three locales and the complete conversation, recovery and concurrency smoke checks passed. Android 8036 uses a secure context and matches the laptop ledger. See [Depth Pass](INTELLIGENT-TRUST-DEPTH.md).
## V9 reference-based preview verification

All 41 Python tests, eight JavaScript syntax checks, four transcript corpora and the complete rendered, Node, concurrency and recovery suites passed. Reference and functioning application screenshots were captured separately. See [Reference Preview](REFERENCE-PREVIEW-V9.md).
## V9 Fluid Depth verification

41 Python tests, eight JavaScript syntax checks, four transcript corpora and the full rendered, conversation, recovery and concurrency suites passed. Browser confirmed and exported the actual test receipt. Android shared ledger, scroll sample and physical voice/cancel passed. See [Fluid Depth](FLUID-DEPTH-V9.md).
## V9 Final audit

41 Python tests, eight JavaScript syntax checks, all ten rendered widths, both themes, three languages, keyboard and approval workflows, Node conversation and recovery, and both financial race checks passed. Original transcript scores stayed 68/72 raw, 71/72 adjudicated, 44/44, 36/36 and 15/16. The first Chrome launch hit a temporary Windows profile lock. Waiting for the profile became part of the audit harness and the rerun passed. [Audit matrix](FINAL-PRODUCT-AUDIT.md)

## V9 final micro-polish

Python unittest discovery passed 41 methods and Node syntax passed eight scripts. The four transcript corpora reproduced 68/72 raw, 44/44, 36/36, and 15/16 with zero writes. Rendered Chrome verified both themes at 320, 360, 390, and 430 CSS pixels, the minimum touch size, the active label contrast, dock placement during focus and keyboard-height reduction, reachable financial review actions, and exact draft feedback in all three languages. The Android system keyboard and physical speech were not retested in this pass.

## V9 Grand Finale

41 Python methods, eight Node syntax checks, rendered Chrome, Node conversation and recovery, and both concurrency checks passed. Original corpus scores stayed 68/72, 44/44, 36/36 and 15/16 with zero writes. Both themes passed desktop renders at 1280×720, 1366×768, 1440×900 and 1920×1080. A 390×844 before/after check found identical measured mobile geometry. Headless Chrome entered fullscreen and rendered the existing 200 percent equivalent reflow check. Physical speech and Android glass appearance await device evidence.

## HisabPulse

42 Python tests passed. The new isolated test verifies overdue sorting, exclusion of cancelled and current-day promises, genuine credit and collection totals, and unchanged backup tables after the briefing. All eight JavaScript syntax checks passed. Existing transcript corpora reproduced 68/72, 44/44, 36/36 and 15/16 with zero writes. Physical recognition was not re-tested for this candidate.

The final rendered Chrome and Node run also passed the Insights metrics card, multilingual sales and restock responses, contextual purchase-cost fallback, pending-review preservation, the 20 consecutive workflows, 12 demo examples and both financial concurrency checks.

## HisabLoop MVP

46 Python tests and eight JavaScript syntax checks passed. The rendered suite verified Inventory, combined review and cancellation at 390px. Node simulated a microphone itemized sale, matching speech alternatives, cancellation, explicit approval and HisabPulse. HTTP tests verified duplicate confirmation, insufficient stock, stale stock review, reversal and rollback when item linkage failed after the stock and ledger updates. Existing financial concurrency and four transcript corpora matched the prior baseline. Physical microphone capture was not tested.

## Intelligent Business Decision Engine

49 Python methods and eight JavaScript syntax checks passed. Advisor fixtures test stockout priority, zero and insufficient budgets, missing purchase costs, overdue priority, customer identity and balances, and zero mutations across all tables and an existing sale review. The four baseline transcript corpora reproduced 68/72, 44/44, 36/36 and 15/16 with zero writes.

The final rendered run also passed the Insights budget button at 390px, and the conversation suite verified that the existing pending review, revision and ledger were unchanged throughout all advisor calls. The retained HisabLoop itemized sale and both concurrency checks passed. Physical microphone capture was not re-tested for this candidate.

## HisabProof

51 Python methods, eight JavaScript syntax checks, rendered Chrome, Node conversation and both financial concurrency checks passed. Proof fixtures covered matching and discrepant counts, zero, invalid counts, ambiguous identities, corrections, missing opening and stock history, linked sale/reversal evidence and zero changes across all stored tables with a pending review. Transcript scores matched 68/72, 44/44, 36/36 and 15/16 with zero writes. Native microphone capture was not retested for this candidate.

## Final submission reliability

51 Python methods and eight JavaScript syntax checks passed. Rendered Chrome confirmed a separate-client sale updates Inventory on navigation. Node reproduced delayed playback cancellation and verified a single subsequent mic session and ignored callbacks after Stop. The complete conversation, itemized sale, advisor, proof and concurrency suites passed. The owner reported transcription needed manual correction. The previous Android address refused the connection and no new endpoint had been observed at packaging.

## Key-free browser acceptance

Real Chrome on the laptop and paired Android fetched Inventory from the dashboard API with HTTP 200 and six persisted products. The microphone trace recorded the final Android transcript Kitna packet Baki Hai. Its normalized text was kitna packet baki hai. The older route sent this to interpret and received HTTP 200 with balance intent and customer clarification. The 8049 handler instead reads current stock and leaves the product unspecified. Named stock queries use the existing read-only proof endpoint.

A follow-up Android microphone trace captured biscuit Ke Kitne packet Baki Hai, normalized to biscuit ke kitne packet baki hai. The actual browser sent Explain biscuit stock to proof and received HTTP 200. The visible card reported Biscuit packet and 24 in stock. No transaction draft was present. Recognition also returned an interim mishearing and no-speech results on separate attempts, so this trace establishes a successful workflow and not a recognition-accuracy rate.
