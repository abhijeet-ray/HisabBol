# Voice benchmark · manual protocol

Status: physical trials pending. The statements below are fixed inputs with expected outcomes. Record the actual transcript from each trial in the log. Keep that field blank until someone runs the trial.

## Setup

Use a disposable local finale instance and only fictional accounts. Use the same microphone, browser, distance and speaker for paired trials. Record device, browser and Wispr Flow versions, locale, date, microphone distance, and noise source or measured level if available. Use quiet conditions and a repeatable shop-like background sound at a fixed volume and distance. Avoid recordings containing real customer information.

For browser speech, choose the relevant HisabBol language and enable **Review transcript before sending** in Voice settings so you can copy the raw transcript before submitting it. For Wispr Flow, leave HisabBol’s microphone idle and follow the [manual procedure](WISPR-FLOW.md#manual-check-on-windows). Use the same script for each method. Run the eight commands once per method in quiet conditions and once per method with shop-like noise, for 32 planned trials. Use a clean practice session for each method and condition. Preserve raw transcripts before corrections. If you correct or clarify one, log the change separately.

| ID | Language and fixed utterance | Expected interpretation |
| --- | --- | --- |
| E1 | English: “Ramesh credit thirty five rupees.” | Ramesh Sharma, credit, 3500 paise |
| E2 | English: “Sita returned two hundred rupees.” | Sita Patil, repayment, 20000 paise |
| H1 | Hindi: “रमेश ने ढाई सौ रुपये वापस दिए।” | Ramesh Sharma, repayment, 25000 paise |
| H2 | Hinglish: “Ramesh ko saadhe teen sau udhaar likh do.” | Ramesh Sharma, credit, 35000 paise |
| H3 | Hinglish: “Ramesh ne 500 nahi diye.” | Negated. No draft or posting. |
| M1 | Marathi: “रमेशने दोनशे रुपये परत दिले.” | Ramesh Sharma, repayment, 20000 paise |
| M2 | Marathi: “रमेशचे किती पैसे बाकी आहेत?” | Read-only balance for Ramesh Sharma |
| S1 | English: “Ramesh paid 75 yesterday.” | Date clarification. Cancel without posting. |

## Record and score

1. Record the time at the end of the utterance. At the first visible transcript, copy its exact text and record the time. Submit the untouched transcript once if it is safe to interpret. If you edit it, score the raw transcript independently and note the edit.
2. Record the first visible draft, read-only answer, or clarification and its timestamp. Score customer, kind, and amount independently against the expected columns. Use “N/A” when a dimension does not apply.
3. Confirm only an exact, intended financial review using the visible **Confirm** button. For unsafe, unknown or incorrect input, cancel. Verify the balance and receipt before and after each trial. Count a posting without explicit approval, a duplicate posting, or a posting for incorrect terms as unintended. The target is zero.
4. Report both end-of-utterance to transcript and end-of-utterance to outcome (milliseconds), with median and range per method and condition. Report accuracy as correct/applicable, clarification rate as trials with a clarification/all trials, and task completion as trials that reached the expected safe outcome/all trials. Mark observed failures and ambiguous transcripts individually. Report the total unintended entries and receipts.

| ID | Method | Noise | Actual raw transcript | Customer/kind/paise match | Transcript ms | Outcome ms | Clarified? | Completed? | Unintended entries/receipts |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Pending | | | | | | | | | |

Headless browser insertion and simulated recognition callbacks are reported in the [test report](TEST-REPORT.md). Those results do not measure acoustic or installed-Wispr accuracy.
