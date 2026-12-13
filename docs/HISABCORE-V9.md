# HisabCore · V9 Phase 1

This candidate is an isolated source copy of the working V8.1 checkout at RC.1 base `974d0f9`. The original Git branch and working tree remain available as before. The sibling `HisabBol-V81-before-V9` directory contains a hash-verified source snapshot, tracked patch, index patch, and original Git status. No Git branch or release tag was changed.

## Native Windows fallback

In PowerShell, run the following from this candidate directory.

    .\Start-HisabCore.ps1

Open http://127.0.0.1:8031/. If the existing Python virtual environment is elsewhere, pass its interpreter with `-Python`. The launcher uses the sibling `HisabBol-V9-native-data` directory for the fictional main and Sandbox databases, binds only to loopback, and runs in public demo mode with maintenance disabled. Stop only the native process with **Ctrl+C** in its launcher console. Start it again with the same command to reuse the fictional databases.

For rollback, stop the 8031 runtime and return to the existing V8.1 at http://127.0.0.1:8021/ or RC.1 at http://127.0.0.1:8018/. No database restore or checkout reset is needed. The Wi-Fi fallback observed during verification was http://172.20.10.11:8021/. Android wireless ADB continues to map its localhost 8021 to V8.1. It does not use V9 or the native database.

## Interpretation and boundaries

The candidate checks payment direction, explicit non-INR units and negative instructions before producing a transaction proposal. Corrections use the same currency policy. Supported pronouns route to an individual balance or ask for an identity. Date-based questions require a ledger cue before returning a daily summary. Marathi account-entry phrasing and localized clarification prompts were improved. Integer paise, draft operation IDs, approval, account revisions, receipts, reversals and workspace routing remain in the existing write path.

The date and intent rules are conservative. Unfamiliar directions or words for amounts may need clarification. Spoken standalone paise and compact `2k` amounts still require a decimal INR restatement. Physical V9 speech and venue tests remain pending.

## Verification

In PowerShell, use the candidate directory and the original checkout's `.venv\Scripts\python.exe`:

    & $python -B -m unittest discover -s tests -v
    & $python -B tests/baseline_smoke.py --chrome 'C:\Program Files\Google\Chrome\Application\chrome.exe'

The final run passed 40 Python methods, including the existing 38, both concurrency checks, six widths and landscape, the Node conversation suite, 20 workflows, 12 demo examples and 12 briefing transcripts. All seven JavaScript files passed syntax checks. Chrome and Node test typed transcripts or simulated recognition, and provide no acoustic accuracy measurement.

The original 72 fixed expectations rose from 59 to 67 exact matches, or 62 to 70 after recording the same three adjudications separately. EN14 correctly extracts a stated rupee price alongside quantity, MIX04 correctly resolves Amit Verma to amitv, and MIX09 correctly parses the allowed amount ₹1,00,000. Two expected valid commands safely require amount clarification in V9. The original corpus dropped from four misleading ready proposals to zero. Its expected safe clarifications rose from 26 to 31 after excluding adjudicated labels. The 44 fresh cases passed all expectations, including 22 expected clarifications. Neither corpus changed any ledger table.

A dedicated disposable native HTTP process verified public administrative restrictions, correct terms, unchanged ledger before approval, one explicit posting, receipt isolation, persistence and identical replay after graceful shutdown and restart. An earlier repeat passed assertions before Windows delayed temporary-file cleanup. The graceful-shutdown rerun passed all assertions and cleanup. The long-running 8031 launcher was verified separately.

The two existing Docker containers were found exited with code 255 after the earlier missing-engine observation. Starting the existing containers recovered the original named mounts, both health endpoints, and existing confirmed receipts. The underlying engine interruption was not established. The original Wi-Fi relay was restored and verified on the current subnet. The phone Chrome tab loaded V8.1 over the existing ADB pairing with a secure context, healthy API and identical main ledger. A fresh physical microphone trial remains pending.
