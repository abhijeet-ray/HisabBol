# HisabIQ 2.0 · Spoken business briefings

Ask the embedded assistant for a briefing through built-in speech, typed input or system dictation. **Daily brief** in Insights opens the same report. The readable card and speech use one dated snapshot. **Listen again** reads that same snapshot. **Stop speech** interrupts it, and the existing mute control keeps output visual. Ask again for current figures.

## Finale examples

| Say or type | Result |
| --- | --- |
| Aaj mere dukaan ka haal batao. | Daily business briefing |
| Aaj ka business summary batao. | Daily business briefing |
| How is my business doing today? | Daily business briefing |
| Give me today’s business summary. | Daily business briefing |
| आज का हिसाब बताओ। | Daily business briefing |
| आजचा हिशोब सांग. | Daily business briefing |
| How much credit did I give today? | Recorded credit for today |
| How much repayment did I collect today? | Recorded repayments for today |
| Who has the highest outstanding balance? | Largest positive account balance |
| Which payment promises are due today? | Open promises due today and the largest three |
| What is my total outstanding balance? | Outstanding credit and customer count |
| Which customers should I follow up with? | Up to three reconciled aged-credit accounts |

Focused queries also accept common localized forms, including “Aaj kitna udhaar diya?”, “आज कितनी वसूली हुई?”, “कुल कितना बकाया है?”, “एकूण किती बाकी आहे?” and “कोणत्या ग्राहकांचा पाठपुरावा करू?”. Output follows the selected assistant language. “Close the day” still opens the detailed closing report.

## What each figure means

- An IST business day is the calendar date in Asia/Kolkata. The briefing captures that date once and reads the selected workspace in one SQLite transaction.
- Recorded credit and repayments use the same entry totals as the daily closing report. A reversal adjusts the original transaction category on the reversal's posting date. These are ledger activity figures.
- Outstanding credit is the sum of positive customer balances. Highest outstanding is the largest positive balance, with a stable tie break. The customer count includes customers with a positive balance.
- Due promises are open payment commitments dated today. The total covers all matching promises and the focused response lists the three largest. Recorded repayments come from entries. A missed promise and the age of a balance do not establish a contractual due date.
- Follow-up priorities reuse HisabCare's oldest-credit-first allocation. Reversed pairs are excluded. Accounts are included only when allocated balances reconcile with the ledger and some credit is strictly older than 30 days. The daily briefing names the largest aged balance. The focused response lists up to three.

The briefing endpoint returns aggregates and a few names and amounts from the active workspace. It excludes the full ledger, administrative diagnostics and backups. The public dashboard still limits its visible history, but reporting calculations use all ledger entries.

Reports leave pending drafts and reviews in place. They create no entries, receipts or promise changes. Briefing playback ends hands-free listening so it cannot automatically restart the microphone. Supported phrases are deliberately limited. The regression suite checks transcripts and simulated speech callbacks. Physical audio playback, recognition accuracy and noisy-shop behavior remain unmeasured.
