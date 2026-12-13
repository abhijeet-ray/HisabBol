# HisabFlow 2.0

## Phase 3B · Finale transcript examples

These 12 examples were checked with fictional accounts. For the four rows marked “recent Ramesh,” first confirm a Ramesh transaction or ask for his balance in the same conversation. The assistant keeps customer context for up to five minutes. Amounts below describe a review that still needs approval.

| Command | Expected result |
| --- | --- |
| Ramesh returned two hundred rupees | ₹200 repayment for Ramesh |
| Ramesh ne do sau wapas diye | ₹200 repayment for Ramesh |
| Ramesh ko saadhe teen sau udhaar likh do | ₹350 credit for Ramesh |
| रमेश ने ढाई सौ रुपये वापस दिए। | ₹250 repayment for Ramesh |
| रमेशने दोनशे रुपये परत दिले. | ₹200 repayment for Ramesh |
| Ramesh ka remaining balance batao | Ramesh balance |
| रमेशचे किती पैसे बाकी आहेत? | Ramesh balance |
| Usne abhi 200 wapas diye | ₹200 repayment with recent Ramesh |
| Uska balance batao | Balance with recent Ramesh |
| He returned another 100 rupees | ₹100 repayment with recent Ramesh |
| त्याने आणखी शंभर रुपये परत दिले | ₹100 repayment with recent Ramesh |
| Sita Patilने don she रुपये परत दिले | ₹200 repayment for Sita, even with recent Ramesh |

### Safety demonstrations

1. Say “Ramesh ne 500 nahi diye” or “Ramesh ne 500 nahi, 300 diye.” Neither proposes a transaction.
2. Say “Ramesh ko 500 aur Sita ko 200 udhaar do.” The assistant asks for each transaction separately. An unknown name in a second numeric `ko` clause also prompts separation.
3. Open a ₹500 Ramesh credit review and say “Amount 500 nahi, 300 hai.” The old draft is canceled atomically, and a new ₹300 review appears. If the stated old amount differs from the review, the existing draft stays pending.
4. While reviewing an entry, say “Customer change karo.” Cancel the current review and submit a new transaction for the intended customer. The spoken request alone leaves the draft unchanged.

Pronoun handling uses a small set of closed patterns. Ambiguous names, unsupported dates, quantities without monetary prices, and contradictory transaction terms require clarification. Fuzzy matches remain suggestions. The examples test transcripts and simulated browser callbacks. Physical microphone accuracy still needs device testing.

## Phase 3A · Voice lifecycle

The embedded assistant uses independent watchdogs for microphone recognition (15 seconds), transcript comparison (5 seconds), and playback (20 seconds). The values live in `voiceTimeouts` in `static/app.js`. Recognition timeout or error releases the microphone immediately. Playback timeout cancels synthesis. Comparison timeout keeps the transcript in the command field for manual review. Recovery messages are available in English, Hindi, and Marathi.

Manual stop, cancellation, and a hidden tab end hands-free listening. Session identity checks ignore recognition callbacks after release and comparison or playback callbacks after interruption. Playback completion can schedule recognition only for the current session. Starting recognition is blocked while the browser reports active or queued speech.

Zero, missing, and low confidence require transcript review. Conflicting financial alternatives require manual review or clarification. The comparison endpoint can still resolve differently worded commands when their financial meaning agrees. Different approval phrases require review, including when both phrases sound affirmative. Hands-free transaction approval still requires explicit wording.

A microphone or comparison failure leaves the draft available for typed correction, confirmation, or cancellation. Amount correction uses the Phase 2B replacement endpoint. An interrupted draft request reuses its operation ID when the same terms are retried in the current conversation. Stale account revisions still prompt a fresh review and require a separate approval.

The automated voice checks simulate browser callbacks. Physical microphone behavior, installed browser speech engines and voices, ambient noise, and mobile interruption behavior still need device testing.
