# Step 01 notes: the agent loop by hand

Model: `gemini-3.8-flash` on the Gemini free API, through its OpenAI-compatible endpoint (zero-cost route, see `docs/quratulain-zero-cost-ai-workflow.md`). The README is written for the Claude Messages API; the loop's design is the same.

## Decisions

| Decision | Options I considered | Who decided | Why | What would change it |
| --- | --- | --- | --- | --- |
| What counts as a match (design call) | <ul> <li>Option A: exact match on price and quantity, nothing lower allowed. </li> <li> Option B: <ul><li> The invoiced quantity must equal the receipt quantity.</li> <li> Both may be lower than or equal to the PO quantity. </li> <li>  The invoice price must be equal to or lower than the PO price. </li> <li> QA department has assured the quality of the goods received.</li> </ul> </li> </ul> | Me | Option B i decide upon, because it fulfills all requirement for a match | Human intervention |
| What counts as a match (design call, revised 15 Dec 2026 after Claude's challenge) | Option A: exact price and quantity, nothing lower allowed. Option B: my first rule (above). Option C: two-way match, invoice vs PO only. Option D: a percentage price tolerance, e.g. 1%. **Chosen: Option B, revised:** <ul><li><b>Match</b>: the invoice has a PO and is from the PO's supplier; every line is on the PO; invoiced quantity equals received quantity; received quantity is no more than the PO quantity; the price is no more than the PO price, or the amount in rupees is over by 0.1% or less; and all invoices on that PO together don't bill more than was received.</li><li><b>Mismatch</b>: invoiced quantity is more than received quantity.</li><li><b>Needs a person</b>: price over the PO by more than 0.1%; a later invoice when the PO is already fully invoiced (possible duplicate); a document with no PO or with negative amounts (a credit); a PO with no goods receipt yet.</li></ul>The goods receipt counts as proof the goods were accepted (no separate QA check). | Me | A higher price can have a real reason (market rate, a higher grade delivered, a government policy change) that the worker can't see, so a person decides. Billing more than was received is plainly wrong from the data alone, so the worker calls it a mismatch. Checking each invoice alone would pay a duplicate twice (CP-2251 and CP-2263). | Human intervention |
| The worker reads only one company's data | (none) | Rail | One company must never see another's invoices | Never |
| When unsure, the worker says so instead of guessing | (none) | Rail | A wrong "match" can lead to a wrong payment | Never |
| Model API | claude messages API is paid therefore prefered to use Gemini native api free, byt tool calls are matched by name and not by required id, therefore OpenAI-compatible endpoint  with the openai sdk is used. | I suggested to use free Gemini api, Claude's suggestion to use openai SDK I accepted | To match Claude Loop and keep $0 cost | If I sit CCDV-F, port the loop to the Claude Messages API |

## Where my loop makes its three decisions

- Which tools run:
- What is kept:
- When to stop:

## Practice questions

- Score:
- Misses (domain, book section re-read):

## Reflection

- What I learned:
- What was hard and how I got past it:
- What I will learn next on my own:
