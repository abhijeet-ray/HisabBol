# Testing and acceptance

## Automated checks

Python 3.12 is recommended (the Docker runtime). Install Node.js 18+ to run the optional JavaScript checks/harness. Use a virtual environment for local Python development.

Windows PowerShell:

```powershell
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements-dev.txt
.\.venv\Scripts\python.exe -m unittest discover -s tests -v
Get-ChildItem static\*.js | ForEach-Object { node --check $_.FullName; if ($LASTEXITCODE -ne 0) { throw 'JS syntax check failed' } }
```

Linux/macOS:

```bash
python3 -m venv .venv
.venv/bin/python -m pip install -r requirements-dev.txt
.venv/bin/python -m unittest discover -s tests -v
for f in static/*.js; do node --check "$f" || exit 1; done
```

The Python test suite uses temporary test databases. It verifies parsing, amounts, ambiguous/unsafe instructions, confirmation/cancellation, idempotency, context, aliases and limits, receipts, promises, reversals, backup/restore, sandbox isolation and reporting. Fixture counts in README are nested within the 18 test methods.

## Conversation harness (disposable server only)

The harness **resets practice data** and simulates DOM and speech-recognition events. Never point it at a ledger you want to preserve. Do not use the regular Docker instance for this test.

Windows PowerShell, terminal 1:

```powershell
$testDir = Join-Path $env:TEMP ("hisabbol-test-" + [guid]::NewGuid().ToString())
New-Item -ItemType Directory -Path $testDir | Out-Null
$env:HISABBOL_DB_PATH = Join-Path $testDir 'test.db'
.\.venv\Scripts\python.exe -m uvicorn app:app --host 127.0.0.1 --port 18744
```

Terminal 2 (same repository folder):

```powershell
$env:HB_TEST_URL = 'http://127.0.0.1:18744'
node tests/test_voice_flow.js
Remove-Item Env:HB_TEST_URL
```

When done, stop terminal 1 with Ctrl+C, then remove its temporary environment setting and directory:

```powershell
Remove-Item Env:HISABBOL_DB_PATH
Remove-Item -LiteralPath $testDir -Recurse -Force
```

Linux/macOS, terminal 1:

```bash
test_dir=$(mktemp -d)
HISABBOL_DB_PATH="$test_dir/test.db" .venv/bin/python -m uvicorn app:app --host 127.0.0.1 --port 18744
```

Terminal 2:

```bash
HB_TEST_URL=http://127.0.0.1:18744 node tests/test_voice_flow.js
```

Stop terminal 1; its temporary test directory can then be removed. Expected harness output includes all 12 library examples and 20 consecutive workflows passing. This is not a rendered browser test.

## Release checks

- [x] 18 Python test methods passed during documentation preparation.
- [x] JavaScript source syntax checks passed.
- [x] Key-free HTTP health and configuration verified.
- [x] Node harness passed against a separate temporary server.
- [ ] Clean-clone Docker build on an independent machine.
- [ ] Desktop and mobile rendering check on a real browser.
- [ ] Live microphone checks for each advertised language, amount correction and name ambiguity.
- [ ] Khata Live timing and microphone stop/restart checks.
- [ ] Persistence after stop/restart with the same project name.

The team reported its local V7.4 prototype works. The documentation environment has no Docker daemon and did not re-test real microphone or rendered UI. Leave the independent checks unchecked until performed.

## Docker Hub troubleshooting

If `python:3.12-slim` cannot be retrieved due to a TLS timeout, run `docker pull python:3.12-slim`, check your network/proxy or try a different connection, then retry the build. Initial Docker and pip downloads require network access. Do not delete the Docker volumes or cached images while troubleshooting. `docker compose up --no-build` can start an existing image but may run an older release.
