# HisabGuard · Phase 2B

Phase 2B adds server-checked review freshness and operation-level retry safety on top of Phase 2A. Every new draft request must include an action `operation_id`; the server binds it to the action and transaction terms in the current workspace. Retrying the same action returns the same draft. Reusing an ID with different terms or for a different correction target returns HTTP 409. Separate IDs still allow genuinely separate same-amount entries.

Every confirmation must include the `review_revision` returned with the draft and the reviewed transaction kind. The backend compares the revision with the customer’s current entry count, balance and credit limit inside the same SQLite write transaction that validates and posts. A mismatch returns HTTP 409 with `detail.code = review_changed` and a fresh `detail.draft`; the browser displays that updated review and asks for approval again. Missing revisions are rejected at request validation. A repeat confirmation of a saved draft returns its immutable original receipt and post-transaction balance even if the account changed later.

Amount correction now uses `POST /api/drafts/{id}/correct` with a required operation ID. The new draft is inserted and the old pending draft is canceled in one immediate SQLite transaction. Repeating the same correction returns the same replacement draft. Invalid or conflicting corrections leave the original pending draft unchanged. Concurrent confirmation and correction serialize: one reviewed amount can be posted, never both. Correction operation keys include the source draft identity.

Backups use `hisabbol-7` and include validated operation records for saved entries. Restore accepts `hisabbol-6` backups by migrating them with an empty operation table. Existing workspace separation remains two local database files, not merchant authentication or production tenant isolation.

The Phase 2B regression suite was added, but the full HTTP TestClient suite could not complete in the current host: the available Python 3.13 process blocks during AnyIO/asyncio startup before the test body reaches an HTTP request. Direct function checks on isolated temporary databases did execute and passed for stale review, immutable retry receipt, concurrent same-key creation, intentional duplicates, correction retry and conflicting reuse, plus v7 validation and v6 migration. These direct checks do not replace the blocked HTTP, browser or container suite. See [test report](TEST-REPORT.md).

## Phase 2A · transaction interpretation

HisabGuard adds transaction-type checks, conservative quantity/price parsing, and a clear choice when a command requests an unsupported effective date. It uses the existing FastAPI/SQLite ledger, integer-paise entries, review card and embedded assistant. It adds no AI provider and no navigation page.

## What happens

The local parser can suggest a customer, kind and amount. It cannot post an entry. The browser displays a pending draft and requires explicit approval. A typed “confirm credit” or “confirm payment” must match the draft kind. In hands-free mode, spoken approval must satisfy the existing explicit-phrase rule. Recognition alternatives that contain a mismatched kind keep the draft open for clarification. The confirmation request includes the reviewed kind, which the server checks against the saved draft. That field detects a conflicting review. It does not authenticate the speaker or establish merchant identity.

The amount parser rejects a recognized quantity unit without currency. With a numeric quantity and a separate explicit rupee amount, it can remove the unit quantity and parse the price through the existing amount rules. Clarification and draft correction call the same amount endpoint, so a quantity cannot become a replacement ₹2 amount.

Supported temporal markers include yesterday, tomorrow, last/previous/next week or month, selected numeric dates, weekdays, and common Hindi and Marathi words or month names. Financial interpretation returns a date clarification while preserving safely parsed customer, type and amount. The review screen offers “Record today” or cancel. Recording today creates a new draft and requires ordinary confirmation. The backend stores today's posting time. It does not create backdated entries. Promise intent and daily summary answers retain their separate paths.

## Phase 0 issue outcomes

| Audit case | Phase 1 checkpoint | Phase 2A |
|---|---|---|
| Credit draft + “confirm payment” / repayment draft + “confirm credit” | Both booked the draft on the fictional database. | Both remain pending with a mismatch explanation. |
| Opposite kinds in recognition alternatives | Generic approval agreement could accept the alternatives. | Any alternative explicitly naming the wrong kind blocks auto-approval and preserves the draft. |
| “Ramesh paid 3 kg” | Parsed as ₹3 repayment. | Unit without a rupee amount asks for amount clarification. No entry or receipt. |
| “Credit 2 dozen” | Could take 2 as rupees despite missing customer. | Unit without a rupee amount does not produce a monetary proposal. Customer and amount clarification remain required. |
| “Ramesh bought 2 kg rice for 150 rupees on credit” | Quantity was not distinguished from the price. | Parses ₹150, retaining 15,000 paise as the reviewed draft amount. |
| “Ramesh paid 500 yesterday” | Parsed as a ₹500 payment for today. | Requires date clarification and offers a deliberate new-today draft or cancellation. |

## Supported amount examples

Existing ₹500, 500 rupees, 500 rupaye, ५०० रुपये, supported Hindi/Marathi amount words, decimals, and Indian grouping continue through the same parser. A quantity followed by a price requires an explicit currency marker on the price. Bare “2 kg for 150” remains unresolved. Conflicting prices, unsupported amount boundaries, or units still present after extraction are rejected.

The unit list covers kg/kilogram/kilo, gram/g, litre/liter/ml, dozen, packet/pack, piece/pcs, and Hindi/Marathi forms. Speech transcription can miss units. Review every proposed transaction.

## Demonstration commands

Use a fresh local practice workspace or the fictional sandbox. These demonstrations need no real merchant data.

1. Normal multilingual proposal: “रमेश को दो सौ रुपये उधार दो” produces a ₹200 credit review. Confirm, then verify the receipt and balance.
2. Contradictory approval: propose “Ramesh credit 100”, then say/type “confirm payment”. The type mismatch is explained, the draft remains pending, and the balance stays unchanged.
3. Quantity without price: “Ramesh paid 3 kg” asks for an amount and proposes no ₹3 entry.
4. Unsupported date: “Ramesh paid 500 yesterday”, then choose “Record today”. A fresh ₹500 repayment review appears. Confirm it explicitly or cancel.
5. Price distinguished from quantity: “Ramesh bought 2 kg rice for 150 rupees on credit” produces a ₹150 review. Changing the amount to “3 kg” asks for clarification. Enter “125.50”, review ₹125.50, and confirm.

Backend tests verify paise, no premature entry/receipt, draft preservation, summaries, and promises. The Node harness verifies all six required safety scenarios. Headless Chrome checks the visible date choice and fresh review. No real microphone test was run.

## Remaining limits

Neither phase adds login, shop-level authorization, restricted administrative restore, or production tenant isolation. Action IDs and revisions protect transaction consistency; they do not authenticate the person or identify the merchant. Public practice data remains shared. Physical speech, actual Wispr Flow, and production recovery are outside the verified Phase 2B scope.
