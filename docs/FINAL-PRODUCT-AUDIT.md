# Final product audit

The isolated 8040 preview uses a separate fictional database. The approved 8039 snapshot contains 68 hash-verified source files. The visual delta is the mobile dock, its focus behavior, and a stylesheet version bump. Backend, financial behavior and speech recognition use the existing code.

## Control verification matrix

Browser and Node workflow tests use disposable ledgers. The rendered control inventory lists discovered controls by route and theme, including each generated customer and receipt action. Passing a workflow verifies the exercised control path. External and unexercised branches are listed explicitly.

| Page or surface | Controls and observed outcomes |
|---|---|
| Home, navigation and dock | Passed. Overview, Customers, Activity, Speak, More, in-page View all links from existing workflow runs, active navigation, single-row layout, portrait and landscape, safe-area CSS and 44px review actions. |
| Customers | Passed. Search and no-result state, customer row navigation, Add customer callback with the native prompt stubbed in the disposable harness. |
| Customer details and khata | Passed. Customer name and balance, history, alias and credit-limit inputs and Save preferences, Set payment promise. Long name and ₹10,00,000 passed at 390 CSS pixels. WhatsApp reminder URL and controls inventoried. Sending through WhatsApp was untested. |
| Activity and review | Passed. Receipt actions, correction, reversal, cancellation, explicit approval, stale review, repeated confirmation, overpayment safeguards in existing browser, Node and Python suites. Read-only history remains separate from proposed entries. |
| Insights and HisabIQ | Passed. Insights navigation, trend and recent balances rendered, Daily brief, read-only context, and Stop speech. Direct checks passed for the 30-day view and exact daily totals disclosure. |
| Promises | Passed. Customer, rupee and date fields, save confirmation and cancellation. The native confirm callback was stubbed for the browser test. Fulfillment UI was inventoried. Fulfillment and balance isolation were covered in backend tests where applicable. |
| Try HisabBol | Passed. Destination and practice examples through existing integration. A live external microphone session in every demo example was untested. |
| Guide, More and settings | Passed. Open and close through Guide and More, Simple and Professional modes, theme changes, voice settings, language switching, settings dismissal, and restored focus. Guide Skip, Next and language buttons inventoried. Complete physical Guide traversal and an assistive-technology reading were untested. |
| Assistant | Passed. Orb and shared dock shortcut, Type or dictate, keyboard insertion and submission, minimize, quick action integration, read-only briefing, abort and recovery. Disclosed confidence review and hands-free controls and conversation-history toggle were inventoried. Speech events in the automated tests are simulated. |
| Financial approval | Passed. Current and projected balances, pending language, warnings in automated edge cases, correction and cancellation, explicit keyboard confirm, stale review reapproval, and one receipt. Both themes and three interface languages passed. |
| Receipt | Passed. Existing export generated and rendered a completed receipt with real test customer, exact amount, and confirmed status. Browser print dialog, printer output, and a physical file download remain separate checks. |
| Empty, loading and recovery | Passed. Empty search, initial loading with the disposable browser request paused, simulated network voice recovery and typed fallback. |

## Findings and investor demonstration

| Severity | Finding |
|---|---|
| P0 | No blocker observed in the completed automated workflows. The Android audit tab initially displayed a localhost error and recovered after reloading. |
| P1 fixed | Previously the dock yielded only to the assistant textarea and pending flow. Focus Customer search or a form input at 390px to reproduce the old fixed dock. 8040 places it in the document flow during editable focus and review. |
| P1 open | Reproduce by opening Type or dictate, entering unsent text, and selecting Minimize. The existing handler preserves text and silently returns. A status explaining why Minimize is unavailable would make the behavior easier to understand. This behavior was kept out of the dock-only change. |
| P2 deferred | Some dense preference and activity sections still require more scrolling than Home. |

The opening view gives voice a clear primary action while the stated balance is visible on the same screen. Desktop keeps a separate voice pane for a laptop-only demo. Typography, surfaces and review and receipt distinctions are consistent in the inspected light and dark captures. Projector legibility, physical screen readers, and other phone models remain unverified. There is no reason to redesign the approved candidate for this audit. Final freeze is subject to review of the open P1 and any outstanding physical checks.

## Physical Android evidence

Android Chrome reported a secure context over the existing wireless ADB connection and fetched the same fictional ledger as the laptop. The owner reported “working” for the bundled physical check. Independent inspection still showed 67 entries and ₹1,250 for Ramesh Sharma, with neither the ₹71 nor the ₹73 credit posted. Physical confirmation and opening the resulting receipt remain unverified.

## Run and roll back

Start .\Start-HisabCore.ps1 in PowerShell to serve 8040 with its own fictional database. Laptop http://127.0.0.1:8040/ and paired Android http://localhost:8040/. Return to the approved 8039 URLs to roll back. For a launcher started by an owner in PowerShell, Ctrl+C stops the 8040 process. Android forwarding can be removed individually with adb reverse --remove tcp:8040.
