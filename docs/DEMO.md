# Judge walkthrough

## Start in a clean practice workspace

Run `docker compose up --build`, open http://localhost:8000, then choose **Try HisabBol → Open isolated demo** (or visit `/sandbox/`). Reset sample data only in that workspace. Choose a language in Voice Settings. Chrome or Edge on localhost is recommended for microphone permissions. If speech is unavailable, type the identical commands; this exercises the same parser and ledger rather than a fake response.

The fictional fresh ledger starts with Ramesh Sharma at ₹1,250 and Sita Patil at ₹850. The sample balances are not real financial records. If you have made other entries, compare changes against the currently displayed balance rather than the original sample total.

## Core walkthrough (roughly three minutes)

| Step | Action | Expected result on clean data |
| --- | --- | --- |
| 1 | `Ramesh ko 300 rupaye udhaar likh do` | Draft: Ramesh, ₹300 credit. Balance unchanged until approval. |
| 2 | `Nahi, 450 kar do` | Updated ₹450 draft, still not saved. |
| 3 | `Haan` (or Confirm) | New Ramesh balance ₹1,700. Receipt available. |
| 4 | `Usne abhi 200 wapas bhi diye` | Context-aware ₹200 repayment draft for Ramesh. |
| 5 | Confirm | Ramesh balance ₹1,500; microphone ready for the next command. |
| 6 | `Sita ne paise wapas diye` then `100` | Clarifies amount only; draft for Sita. |
| 7 | Confirm | Sita balance ₹750. No conversation reset required. |
| 8 | `Amit ne 500 rupaye diye` | Ask which Amit; no write without exact customer and confirmation. Cancel after demonstrating. |
| 9 | Switch to Simple mode and Hindi or Marathi | Accessible controls and regional prompts; some labels may remain English. |
| 10 | `Aaj ka hisab band karo` | Real closing report; listen or download. |

Use tap-to-speak for predictable video recording. Khata Live requires explicit approval wording such as `Haan pakka karo` or manual confirmation; bare approvals may be held for review. The microphone pauses during spoken playback. Recognition errors require retry or typing.

## Optional challenges

- **Ambiguous amount:** `Ramesh ko 300 ya 500 udhaar do` → ask for one exact amount, then cancel.
- **Duplicate confirmation:** repeat confirmation after a successful transaction → no second entry.
- **Overpayment:** attempt a repayment larger than the current outstanding balance → rejected or clarified before saving.
- **Credit limit:** set a limit in the customer profile, then propose an amount that would exceed it → additional override approval is required.
- **Receipt:** download a newly confirmed transaction's HTML receipt and inspect its previous and updated balances.
- **Correction:** reverse a confirmed entry from its activity record; confirm the reversal and verify the linked history.
- **Promise:** `Ramesh will pay 500 tomorrow` → verify the promise details, then save. No balance change.
- **Backup:** export the practice ledger JSON; use only practice data to test restore.
- **Isolation:** compare the main ledger before/after resetting the practice workspace. The main ledger should remain unchanged.

The 12 examples in Try HisabBol and the three guided sequences use actual code paths. Do not treat successful text fixtures as evidence of microphone accuracy. Record failures honestly if demonstrating real speech.
