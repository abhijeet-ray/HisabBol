# V9 Phase 3 · Finale presentation preview

The complete approved Phase 2 source was copied and hash-verified before editing. The Phase 3 product changes are confined to static/style.css and the document title and stylesheet version in static/index.html. Python, application JavaScript, DOM identifiers, financial review handlers and speech processing are unchanged. The PowerShell launcher now defaults to 8033 with a separate fictional database. The browser harness has expanded coverage.

## Preview and rollback

Run .\Start-HisabCore.ps1 from this directory. Open http://127.0.0.1:8033/ on the laptop or http://localhost:8033/ on the paired Android phone. Public-demo maintenance restrictions are active. The earlier 8032, 8031 and 8021 ADB reverses and original runtimes stay available. Press Ctrl+C in the Phase 3 launcher console to stop only 8033. If removing wireless forwarding, use adb reverse --remove tcp:8033 on the paired transport. Return to port 8032 for Phase 2. No Git or database rollback is required.

## Verified results

All 41 Python tests and seven JavaScript syntax checks passed. The isolated full smoke run passed rendered date choice and cancellation, text editing, stale review and explicit approval, receipt persistence in the ledger, the read-only briefing, Node conversation and simulated speech recovery, 20 workflows, 12 examples and both financial races. Rendered checks covered 320, 360, 390, 430, 640, 768, 1024, 1280, 1440 and 1920 CSS pixels, 640x360 landscape, and a 640px layout equivalent to the available width of a 1280px viewport at 200 percent zoom. Both themes and English, Hindi and Marathi review labels were tested. Confirm and Cancel remained reachable with visible hit targets of at least 44 CSS pixels. Review body text contrast measured 14.91:1 in light and 13.33:1 in dark. These checks do not constitute a full WCAG audit.

Original audit 68/72 raw and 71/72 after the same three adjudications, Phase 1 challenge 44/44, Phase 2 development 36/36 and holdout 15/16. Corpus runs used isolated fictional data and wrote no ledger records.

Android Chrome reported a secure context and granted microphone permission. The 8033 tab returned a healthy API and the same fictional ledger as the laptop. The owner confirmed microphone input and review controls. A matching ₹35 confirmed receipt was present when the first trial was inspected, so it was excluded as cancellation evidence. In a distinct follow-up, the owner cancelled the ₹37 review. The API independently verified that the entry count and balance for Ramesh stayed unchanged and no ₹37 credit posted. The earlier fictional ₹35 receipt was preserved. Physical projector readability and broader acoustic or assistive-technology testing remain open. CSS uses the existing textual status for cancellation and recoverable speech errors because those outcomes do not have distinct application state hooks.
