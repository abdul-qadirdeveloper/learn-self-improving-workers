# Step 01 notes: the agent loop by hand

Model: `gemini-3.8-flash` on the Gemini free API, through its OpenAI-compatible endpoint (zero-cost route, see `docs/quratulain-zero-cost-ai-workflow.md`). The README is written for the Claude Messages API; the loop's design is the same.

## Decisions

| Decision | Options I considered | Who decided | Why | What would change it |
| --- | --- | --- | --- | --- |
| What counts as a match (design call) | <ul> <li>Option A: exact match on price and quantity, nothing lower allowed. </li> <li> Option B: <ul><li> The invoiced quantity must equal the receipt quantity.</li> <li> Both may be lower than or equal to the PO quantity. </li> <li>  The invoice price must be equal to or lower than the PO price. </li> <li> QA department has assured the quality of the goods received.</li> </ul> </li> </ul> | Me | Option B i decide upon, because it fulfills all requirement for a match | Human intervention |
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
