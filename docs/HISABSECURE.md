# HisabSecure · Phase 4

Both modes are for fictional records. Public visitors share a disposable ledger. The main and practice workspaces use separate SQLite files, but visitors in the same workspace share its data. Per-session isolation is deferred because it requires session ownership and changes to ledger routing and storage.

| Server configuration | Administrative behavior |
| --- | --- |
| `HISABBOL_DEMO_MODE=public` (default) | Backup, restore, diagnostics and practice reset return 403 on both workspace routes, even when a token is supplied. The dashboard returns up to 200 recent history rows. |
| `HISABBOL_DEMO_MODE=local` | The same routes are disabled unless the server has a maintenance token of at least 32 characters. Authorized requests must use the bearer header. Reset is practice-only and restore requires explicit confirmation. |

The application never exposes the token to its frontend. A loopback connection alone does not authorize maintenance. Normal financial reviews, individual receipts, closing reports and the voice assistant remain available. The dashboard no longer offers a bulk CSV or backup and restore buttons.

## Start an isolated local finale instance

Use PowerShell in this checkout. Use a fresh Compose project, verify the chosen port is available, and keep the instance bound to loopback. Choose the same project name later to keep its fictional records.

```powershell
$project = 'hisabbol-v8-finale-' + [guid]::NewGuid().ToString('N').Substring(0,8)
$env:HISABBOL_DEMO_MODE = 'local'
$env:HISABBOL_PORT = '8018'
docker compose -p $project up --build -d
Invoke-RestMethod http://127.0.0.1:8018/api/health
```

Compose mounts `<project>_ledger_data` and uses `/data/hisabbol-v8-demo.db` and its companion practice file. For a native run, set `HISABBOL_DB_PATH` to a new dedicated directory and bind Uvicorn to `127.0.0.1`. The default native filename is `hisabbol-v8-demo.db`. Stop with `docker compose -p $project down` to retain storage.

To enable maintenance, generate a random token, set it in the same shell, and recreate only the finale service. Compose retains the project volume across recreation.

```powershell
$env:HISABBOL_ADMIN_TOKEN = [guid]::NewGuid().ToString('N') + [guid]::NewGuid().ToString('N')
docker compose -p $project up -d --force-recreate
$maintenance = @{ Authorization = "Bearer $env:HISABBOL_ADMIN_TOKEN" }
$base = 'http://127.0.0.1:8018'
Invoke-WebRequest "$base/sandbox/api/backup" -Headers $maintenance -OutFile 'hisabbol-backup-finale.json'
```

With the same headers, `/sandbox/api/evaluation` provides diagnostics. An explicit `POST /sandbox/api/reset-sandbox` with `{"confirm":true}` resets practice only. Restore uses `POST /api/restore` for main or `POST /sandbox/api/restore` for practice, with the JSON object `{"confirm":true,"backup":...}`. A successful restore replaces the selected fictional workspace. Keep the file and token private, confirm the destination, and export the current workspace before restoring. Version 7 and compatible version 6 are accepted. Recreate the service with an empty token to disable maintenance again.

## Browser and request protections

The server sets a same-origin script policy, blocks framing and MIME sniffing, suppresses referrers, allows microphone access only to the same origin, and marks API responses `no-store`. Inline styles are allowed for the current dashboard. Browser speech recognition may use an external speech service. Typed entry remains available.

Ordinary API request bodies are capped at 16 KiB, with a 10 MB cap for authorized restore. Limits apply to streamed bodies as well as advertised lengths. Uploads have a 10-second deadline and each server process accepts at most 32 concurrent API requests before shedding load, with health requests exempt. Command length and backup row limits also apply. These controls do not provide per-visitor quotas or protect against sustained distributed abuse.

Production work still includes merchant identity, tenant authorization, data privacy, operator auditing, stronger public abuse protection, and recovery planning. Keep the server's maintenance token out of logs, source control and browser storage. See [test evidence](TEST-REPORT.md#phase-4-hisabsecure).
