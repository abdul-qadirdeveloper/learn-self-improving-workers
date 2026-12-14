# Step 00 notes: readiness check

Result for each of the six checks in this step's README. "Pass" means I did the test myself; anything else lists what I still have to do or read.

## 1. A Part I server you can build on

- Highest `step-NN-done` tag in my Part I fork: step-21-done
- Cross-tenant tests at that step, run today: pass, 14 Dec 2026, test/tenancy 7/7, whole suite 29/29 in 4 files
- **Result:** pass

## 2. Git, GitHub Desktop and your Claude project

- Fork cloned with GitHub Desktop to `D:\Claude\learn-self-improving-workers`: done
- Claude project created, with the folder and the fork added and the "never commit or push" instruction: done
- Claude in this thread has read and write access to the folder only. It has no shell on this computer, so it cannot run `git` here, and it did not commit or push.
- **Result:** _pass once the `step-00: readiness check` commit and the `step-00-done` tag, made by me, show on my fork's GitHub page_

## 3. A Console workspace with a spending limit

- `.gitignore` ignores `.env`, `.env.*` and `.dev.vars` (and keeps `.env.example` and `.dev.vars.example`): checked by Claude
- `.env.example` in the repo root holds only placeholders for `GEMINI_API_KEY` and `ANTHROPIC_API_KEY`: created by Claude
- Route: zero-cost (docs/quratulain-zero-cost-ai-workflow.md). The worker runs on Google's Gemini free API, not Claude.
- Model: `gemini-3.8-flash` (supports function calling), set as `MODEL_NAME` in `.env`
- Bootcamp-only key: yes. One key in the Google AI Studio project `learn-self-improving-workers`, made for this bootcamp only, kept in my local git-ignored `.env` and nowhere else
- Provider's free-tier limit, in place of a spending limit: 5 requests a minute, 250,000 input tokens a minute, 20 requests a day for Gemini 3.8 Flash (AI Studio Rate Limit page, Free tier, checked 14 Dec 2026). With only 20 live runs a day, tests run against recorded model answers and live runs are saved for the end of each piece of work.
- Data note: on the free tier, Google may use prompts to train its models. I send only made-up bootcamp data, never keys or real people's data.
- CCDV-F note: if I sit CCDV-F, I will run at least steps 4 and 5 on Claude first, or step 27's drills on the real Claude API.
- **Result:** pass (zero-cost route: free-tier limits in place of a spending limit)

## 4. Reading an agent loop in TypeScript

Claude wrote this loop without explaining it. My answers are below it, written without help.

```ts
import Anthropic from "@anthropic-ai/sdk";

const client = new Anthropic();

const tools: Anthropic.Tool[] = [
  {
    name: "get_invoice_total",
    description: "Return the total of a supplier invoice by its number.",
    input_schema: {
      type: "object",
      properties: { invoice_number: { type: "string" } },
      required: ["invoice_number"],
    },
  },
];

function getInvoiceTotal(invoiceNumber: string): string {
  return invoiceNumber === "INV-1001" ? "PKR 84,500" : "not found";
}

const messages: Anthropic.MessageParam[] = [
  { role: "user", content: "What is the total of invoice INV-1001?" },
];

while (true) {
  const response = await client.messages.create({
    model: "claude-sonnet-5-5",
    max_tokens: 1024,
    tools,
    messages,
  });
  messages.push({ role: "assistant", content: response.content });
  if (response.stop_reason !== "tool_use") {
    const text = response.content.find((b) => b.type === "text");
    console.log(text?.text);
    break;
  }
  const results: Anthropic.ToolResultBlockParam[] = [];
  for (const block of response.content) {
    if (block.type !== "tool_use") continue;
    const input = block.input as { invoice_number: string };
    results.push({ type: "tool_result", tool_use_id: block.id, content: getInvoiceTotal(input.invoice_number) });
  }
  messages.push({ role: "user", content: results });
}
```

- Where the loop stops: when the stop reason is not `tool_use`, inside the `while (true)` loop, at the `if (response.stop_reason !== "tool_use")` check (it prints the text and `break`s)
- Where the tool runs: in the `for` loop inside the `while`, which takes `invoice_number` from the tool_use block's input and calls `getInvoiceTotal`
- What is sent back after it runs: the invoice total "PKR 84,500" returned by `getInvoiceTotal`, in a message with role `user`
- Claude's check of my answers (14 Dec 2026): 1 right. 2 right; the tool runs in my program, never inside the model. 3 mostly right: the result goes back in a `user` message, but it isn't printed. It is a `tool_result` block whose `tool_use_id` matches the model's `tool_use` block, pushed onto `messages` and sent with the next `messages.create` call. Revised answer 3: after the tool runs, the program builds a `tool_result` block containing the returned value ("PKR 84,500") and sets its `tool_use_id` to match the id from the model's `tool_use` block. It then appends this inside a new `user` message onto the `messages` array and sends it back on the next `messages.create` call. Claude: right.
- **Result:** pass (3 of 3, answer 3 after one revision)

## 5. Reading a trace

- Trace I read: an example JSON trace from Claude (run `run-7f3a`, 5 spans: two model calls, two tool calls under one run span)
- Slowest span: `s4`, `tool.get_goods_receipt` (5,005 ms, from 1,995 to 7,000 ms)
- Failed tool call: `s4`, `tool.get_goods_receipt` for PO-2231, status `error`, timeout after 5,000 ms
- Claude agrees: yes. The parent `run` span (9,400 ms) covers the others, so it isn't counted as a step. Next slowest are the second model call (2,380 ms) and the first (1,840 ms). The failed tool took more than half of the run's time.
- **Result:** pass

## 6. Managing AI work

Four-part brief for "close this week's supplier invoices for one company":

1. **Outcome:** Close this week's supplier invoices for one company. Done when every open invoice has a status, a policy citation and a verified three-way match check.
2. **Context:** The AP approver approves the close, and the accounting clerk checks the exception rows before posting. Payment terms and vendor status come from the vendor master record, not the invoice.
3. **Format:** Send back two items: a proposal CSV with one row per open invoice, showing invoice number, vendor, amount, match status, decision and policy section; and a short summary memo in the chat.
4. **Constraints:** Quote invoice numbers, dates and amounts exactly as recorded, and leave foreign-currency invoices unconverted.

What the worker may never do without a person: post a ledger entry, release a payment, or override a price or quantity mismatch without explicit human sign-off.

- Claude's check (14 Dec 2026): all four parts present, and the limit names real actions (posting, paying, overriding a mismatch). Open points to sharpen later (step 20's job definition): which invoices count as "open" this week, the list of allowed statuses, and which source wins when the invoice and the PO or goods receipt disagree on price or quantity.
- **Result:** pass

## Reflection

- What I learned: make sure the tests pass, the database is working and the AI limit is available.
- What was hard, and how I got past it: the database quota was used up on Neon, so I created a new project, created a new database from Part I step 21, and ran the tests again.
- What I will learn next on my own: writing an agent loop in code that calls the API.
