# Finale demo · HisabBol V8.0.0-rc.1

Use only fictional data. The core demonstration is followed by optional scenarios so the presenter can adapt to the allotted time.

## Start and verify

In PowerShell at the repository root, verify port 8018 is available and launch a dedicated project.

~~~powershell
$env:HISABBOL_DEMO_MODE = 'local'
$env:HISABBOL_BIND_HOST = '127.0.0.1'
$env:HISABBOL_PORT = '8018'
$env:HISABBOL_ADMIN_TOKEN = ''
docker compose -p hisabbol-v8-finale up --build -d
Invoke-RestMethod http://127.0.0.1:8018/api/health
Invoke-RestMethod http://127.0.0.1:8018/sandbox/api/config
~~~

Open [the practice workspace](http://127.0.0.1:8018/sandbox/). Verify that health is `ok`, configuration says `local` and fictional data only, and the browser tab says V8.0.0-rc.1. Keep this project name and port when restarting.

~~~powershell
docker compose -p hisabbol-v8-finale down
docker compose -p hisabbol-v8-finale up -d
docker compose -p hisabbol-v8-finale restart hisabbol
~~~

Use the first command to stop and retain data. Use the second after stopping and the third to restart a running service. A new shell needs the same environment settings. The volume **hisabbol-v8-finale_ledger_data** retains both fictional databases. Keep all pre-existing volumes.

## Required starting state

Use freshly seeded practice data. Before any demonstration entry, verify:

| Fictional customer | Seeded outstanding |
| --- | ---: |
| Ramesh Sharma | ₹1,250 |
| Sita Patil | ₹850 |
| Amit Verma | ₹2,100 |
| Amit Patel | ₹950 |
| Meena Joshi | ₹600 |
| Sunil Yadav | ₹3,050 |
| **Total** | **₹8,800** |

Fresh seeding on the demonstration day records ₹450 credit and ₹500 repayments for that IST date, with zero open promises. If the workspace was seeded on an earlier day, reseed on the day of the rehearsal or demonstrate changes against the actual dated starting figures.

## Core demonstration

1. **Propose credit.** Say or type “Ramesh ko 300 rupaye udhaar likh do.” Show the ₹300 review for Ramesh Sharma and his current ₹1,250 balance. The projected balance is ₹1,550. No receipt exists yet.
2. **Correct the amount.** Say or type “Nahi, 450 kar do.” The reviewed amount becomes ₹450, the projection becomes ₹1,700, and the earlier draft cannot post. Click **Confirm**. Show one ₹450 credit receipt and the new balance.
3. **Use conversation context.** Immediately say or type “Usne abhi 200 wapas bhi diye.” Show that the repayment review names Ramesh before confirming. Confirm once. His balance becomes ₹1,500 and the repayment has its own receipt.
4. **Dictate or paste.** Click **Type or dictate** and use the installed app's shortcut to insert “Sita Patil credit 35.” Keep the built-in microphone idle. Edit the text if needed, send it, show the ₹35 credit review, then use **Confirm**. Sita's balance becomes ₹885. If live dictation is unavailable, paste the same text and identify the demonstration as typed or pasted input.
5. **Ask for a briefing.** Say or type “Aaj ka business summary batao.” The dated IST card shows ₹935 recorded credit, ₹700 recorded repayments, ₹9,085 outstanding, six customers with balances, and no due promises, assuming a same-day fresh seed and no extra transactions. The displayed and spoken amounts use the same snapshot. Use **Stop speech** or mute to demonstrate control.

## Optional scenarios

- **HisabGuard ambiguity and dates.** Say “Amit paid 50.” Show both Amit accounts and cancel. Say “Ramesh paid 75 yesterday.” Show the date clarification and cancel. Say “Ramesh paid 3 kg.” Show amount clarification. Each scenario leaves balances and receipts unchanged unless the presenter deliberately completes a valid new review.
- **Wrong approval type.** Open a credit draft and, with the built-in microphone, say “confirm payment.” Show that the pending credit is preserved and cancel it. When using the typed field instead, submitting an approval phrase directs the user to the review card.
- **Read-only with a draft open.** Propose “Ramesh credit 10” and ask for today's business summary. Show the original review alongside the briefing. Confirm nothing, then cancel the draft.
- **Mobile.** At a narrow width, show the wrapped navigation and **Go to voice assistant**. Open a review, inspect customer/type/amount/balances, and use keyboard or touch to cancel. Distinguish desktop viewport simulation from an actual phone.
- **Reversal.** After the core script, choose Sita's ₹35 credit in Activity and review **Correct entry**. Confirm the reversal deliberately. Sita returns to ₹850. The original receipt remains in history, marked reversed, and the reversal has its own linked receipt.
- **Promise.** In Promises, create a ₹300 promise for Ramesh due today. Ask “Which payment promises are due today?” Show the commitment and verify that recorded repayment and outstanding totals did not move.

## Recovery and maintenance

- If microphone access fails, stop built-in listening, focus **Type or dictate**, enter the same command and inspect the resulting review. Recovery itself does not confirm a draft.
- If a draft or correction request loses its response, reconnect and retry the same terms. The client reuses the operation ID for that retry. If confirmation is uncertain, check Activity or retry the same confirmation, which returns the original receipt if already saved. Avoid creating a second transaction for the same event. A stale revision displays an updated review and needs another explicit approval.
- Reset only the dedicated finale practice workspace. For fresh rehearsal data, use the maintenance sequence below, then check the seeded balances. Take a backup first when retaining the current rehearsal matters.

~~~powershell
$env:HISABBOL_ADMIN_TOKEN = [guid]::NewGuid().ToString('N') + [guid]::NewGuid().ToString('N')
docker compose -p hisabbol-v8-finale up -d --force-recreate
$base = 'http://127.0.0.1:8018'
$headers = @{ Authorization = "Bearer $env:HISABBOL_ADMIN_TOKEN" }
Invoke-WebRequest "$base/sandbox/api/backup" -Headers $headers -OutFile 'hisabbol-backup-finale.json'
# Optional, destructive only to this project's fictional practice ledger:
Invoke-RestMethod "$base/sandbox/api/reset-sandbox" -Method Post -Headers $headers -ContentType 'application/json' -Body '{"confirm":true}'
~~~

For the backup demonstration, show that an unauthenticated request is rejected, then download the authorized practice backup without displaying the token. The export is format 7. Show the download or its format field. Keep live restore outside the core demonstration. After maintenance, set **HISABBOL_ADMIN_TOKEN** to an empty string and run **docker compose -p hisabbol-v8-finale up -d --force-recreate**. Refresh the practice page. [Administrative operations](HISABSECURE.md)
