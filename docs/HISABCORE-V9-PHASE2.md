# HisabBol V9 · Phase 2

The accepted Phase 1 source was copied and verified file by file before implementation. This candidate uses port 8032 and separate fictional data. The existing V9 Phase 1 runtime stays on 8031, V8.1 stays on 8021, and RC.1 stays on 8018.

## Run and roll back

In PowerShell from this candidate directory:

    .\Start-HisabCore.ps1

Open http://127.0.0.1:8032/ on the laptop. For the previously paired Android phone, use the same ADB transport to map port 8032 and open http://localhost:8032/ in Chrome. Keep the existing reverses on 8021 and 8031.

    & 'C:\platform-tools\adb.exe' devices -l
    & 'C:\platform-tools\adb.exe' -s '<paired-device-serial>' reverse tcp:8032 tcp:8032
    & 'C:\platform-tools\adb.exe' -s '<paired-device-serial>' reverse --list

Press **Ctrl+C** in the 8032 launcher console for rollback. To remove only the Phase 2 mapping, run the same ADB command with `reverse --remove tcp:8032`. Return to 8031, or to the existing V8.1 or RC.1 demo. No checkout reset, database copy or database restore is needed.

## Behavior

Validated pronoun follow-ups may propose a credit or repayment against the active customer. A named balance question or explicit account navigation switches context. Ambiguous or incomplete new commands and cancellation clear stale context. A proposal still requires fresh financial review and explicit approval. Whole-thousand shorthand such as `2k` applies only through existing currency, quantity, date, sign and amount validation. Decimal shorthand and standalone spoken paise still need a supported rupee amount.

Natural wording for highest outstanding balance, collections and follow-up uses the existing HisabIQ results. The conversational changes leave the recognizer, synthesis watchdogs, recording policy, external dictation and financial write path in place. No provider or dependency was added.

## Evidence

| Check | Phase 1 | Phase 2 |
|---|---:|---:|
| Original 72, unchanged exact expectations | 67 | 68 |
| Original 72, same three Phase 1 adjudications | 70 | 71 |
| Phase 1 challenge | 44/44 | 44/44 |
| Phase 2 development corpus | 23/36 | 36/36 |
| Separate holdout, first evaluated after parser implementation | 8/16 | 15/16 |

The held-out phrase “She only returned 67 rupees” asks which customer rather than carrying context through the untested modifier. The parser was left unchanged after opening the holdout. No transcript test mutated the fictional database. There were zero misleading ready proposals in the Phase 2 safety cases. The original off-script labels retain the three Phase 1 adjudications in the [Phase 1 report](HISABCORE-V9.md).

The existing 40 Python tests and one new corpus test passed. The isolated smoke run passed six widths and landscape, 20 workflows, 12 examples, 12 briefing transcripts, both concurrency checks, the speech recovery simulations, and a new conversation that switched customers, rejected ambiguous correction terms, required approval, and produced one receipt. Native persistence and replay passed on separate disposable SQLite databases. No acoustic accuracy is inferred from those tests.

Android Chrome loaded ports 8031 and 8032 as secure contexts, and each matched its laptop ledger. The owner confirmed built-in speech and typed fallback on 8031. At 8032 the browser reported granted microphone permission. The owner confirmed the built-in microphone returned the highest-balance briefing and Type or dictate returned the collections briefing. These were two physical read-only checks. Multilingual microphone coverage, acoustic accuracy, venue Wi-Fi and shop noise remain unmeasured.
