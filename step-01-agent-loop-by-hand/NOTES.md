# Step 01 notes: the agent loop by hand

Model: `gemini-4-hydrogen` (set as `MODEL_NAME` in the root `.env`; `gemini-3.8-flash` stays pinned in `src/config.ts` as the fallback) on the Gemini free API, through its OpenAI-compatible endpoint (zero-cost route, see `docs/quratulain-zero-cost-ai-workflow.md`). The README is written for the Claude Messages API; the loop's design is the same.

Free-tier limits for Gemini 4 Hydrogen (AI Studio Rate Limit page, 15 Dec 2026): 5 requests a minute, 250,000 tokens a minute, 20 requests a day. Same as Gemini 3.8 Flash.

## Decisions

| Decision | Options I considered | Who decided | Why | What would change it |
| --- | --- | --- | --- | --- |
| What counts as a match (design call) | <ul> <li>Option A: exact match on price and quantity, nothing lower allowed. </li> <li> Option B: <ul><li> The invoiced quantity must equal the receipt quantity.</li> <li> Both may be lower than or equal to the PO quantity. </li> <li>  The invoice price must be equal to or lower than the PO price. </li> <li> QA department has assured the quality of the goods received.</li> </ul> </li> </ul> | Me | Option B i decide upon, because it fulfills all requirement for a match | Human intervention |
| What counts as a match (design call, revised 15 Dec 2026 after Claude's challenge) | Option A: exact price and quantity, nothing lower allowed. Option B: my first rule (above). Option C: two-way match, invoice vs PO only. Option D: a percentage price tolerance, e.g. 1%. **Chosen: Option B, revised:** <ul><li><b>Match</b>: the invoice has a PO and is from the PO's supplier; every line is on the PO; invoiced quantity equals received quantity; received quantity is no more than the PO quantity; the price is no more than the PO price, or the amount in rupees is over by 0.1% or less; and all invoices on that PO together don't bill more than was received.</li><li><b>Mismatch</b>: invoiced quantity is more than received quantity.</li><li><b>Needs a person</b>: price over the PO by more than 0.1%; a later invoice when the PO is already fully invoiced (possible duplicate); a document with no PO or with negative amounts (a credit); a PO with no goods receipt yet.</li></ul>The goods receipt counts as proof the goods were accepted (no separate QA check). | Me | A higher price can have a real reason (market rate, a higher grade delivered, a government policy change) that the worker can't see, so a person decides. Billing more than was received is plainly wrong from the data alone, so the worker calls it a mismatch. Checking each invoice alone would pay a duplicate twice (CP-2251 and CP-2263). | Human intervention |
| Who applies the match rule (15 Dec 2026) | Option one: the model reads the rule in its prompt and labels each invoice. Option two: my code computes the label; the model gathers data and explains. First chose option one, then changed to option two after Claude asked what happens if the model labels the same invoice differently on two runs. | Me | Arithmetic like the 0.1% tolerance should not be done by the model: it costs tokens, and the model's sums can't be trusted. Code gives the same answer every time. | Human intervention |
| Where the code's match rule sits in the loop (15 Dec 2026) | A: a fourth tool, apply_match_rule(invoice_number), that runs my rule in code and returns the label and reason. B: the data tools return the checks with the data, and the model picks the label. C: the model labels first, and code re-checks every label after the loop. | Me | I prefer one job per tool (granularity), and with A the model never does the sums. | Human intervention |
| A status (open or closed) on every purchase order (15 Dec 2026) | Count every invoice on a PO, paid ones included; count only open invoices and mark each PO open or closed | Me | Counting paid invoices would make the list long every time; a closed PO tells the worker that a new invoice on it needs a person | Human intervention |
| How the data layer reads a company's data (15 Dec 2026) | A: load all of one company's files up front; B: a data interface with one method per question, so a database later fetches only what is asked; C: load each file lazily when a tool first needs it | Me | Step 3 replaces this data layer with my Part I MCP server on Neon, and the files are tiny, so loading everything is fine for step 01 | if MCP call is consuming more tokens |
| Model (15 Dec 2026) | Keep `gemini-3.8-flash` and retry later; switch to `gemini-4-hydrogen` | Me | The first live triage on gemini-3.8-flash failed with 503 UNAVAILABLE ("model is currently experiencing high demand") before turn 1. Gemini 4 Hydrogen has the same free-tier limits, and changing `MODEL_NAME` needs no code change | Gemini 4 Hydrogen doesn't support tool calling, or it is overloaded too |
| The worker reads only one company's data | (none) | Rail | One company must never see another's invoices | Never |
| When unsure, the worker says so instead of guessing | (none) | Rail | A wrong "match" can lead to a wrong payment | Never |
| Model API | claude messages API is paid therefore preferred to use Gemini native api free, byt tool calls are matched by name and not by required id, therefore OpenAI-compatible endpoint  with the openai sdk is used. | I suggested to use free Gemini api, Claude's suggestion to use openai SDK I accepted | To match Claude Loop and keep $0 cost | If I sit CCDV-F, port the loop to the Claude Messages API |

## Failures seen (examples for step 2)

- 15 Dec 2026, first live triage on `gemini-3.8-flash`: `503 UNAVAILABLE`, "This model is currently experiencing high demand." The run looked stuck because the OpenAI SDK retried twice with backoff before printing the error. The loop never reached turn 1.

## Where my loop makes its three decisions

- Which tools run: Line 81 runs a tool, based on the decision made at line 73 (run tool if asked by model), line 75 (run every call it is asked for) and tools. ts only listed names will be called, otherwise a bad arguments error. 
- What is kept: at line 65, it records loop message, then at line 77 it handles failed tool call and at line 86 when tool call success, and a failed tool is also recorded.
- When to stop: at line 91 it switches with finish_reason and stops, it also stops at line 103, when turn limit exceeds, at line 88, it call's the model again, and line 62 stops with an error if model returns nothing.

## Practice questions

- Score: 10 out of 13
- Misses (domain, book section re-read): 21.2 How do I describe a tool to the model?, 21.4 What do I send back after I run a tool?

## Reflection

- What I learned: I learned how to call agent loop by code, how to define rules for certain conditions
- What was hard and how I got past it: deciding upon rules for labeling invoices with Match or Not Match or human required.
- What I will learn next on my own: I will learn how to do the same agent loop code with Claude code, openAI and Groke.
