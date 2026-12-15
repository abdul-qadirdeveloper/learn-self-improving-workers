// The worker's four read-only tools: what the model sees (definitions) and
// what our code does (handlers). Every handler reads only the company the
// run was started for; no tool takes a company from the model.
import type OpenAI from "openai";
import type { CompanyData } from "./data.js";

type ToolDef = OpenAI.Chat.Completions.ChatCompletionFunctionTool;

const poNumberSchema = {
  type: "object",
  properties: {
    po_number: { type: "string", description: "The purchase order number, for example PO-KF-0007." },
  },
  required: ["po_number"],
  additionalProperties: false,
} as const;

export const toolDefinitions: ToolDef[] = [
  {
    type: "function",
    function: {
      name: "list_open_invoices",
      description:
        "List this company's open (unpaid) supplier invoices: number, supplier, PO number, date, total and document title. Call this first to see what needs triage. Takes no input.",
      parameters: { type: "object", properties: {}, required: [], additionalProperties: false },
      strict: true,
    },
  },
  {
    type: "function",
    function: {
      name: "get_purchase_order",
      description:
        "Get one purchase order by number: supplier, status (open or closed), and each line's item, quantity ordered and unit price. Use it to explain a result.",
      parameters: poNumberSchema,
      strict: true,
    },
  },
  {
    type: "function",
    function: {
      name: "get_goods_receipt",
      description:
        "Get the goods receipt for a purchase order: the quantity actually received of each item. Returns an error if nothing has been received yet. Use it to explain a result.",
      parameters: poNumberSchema,
      strict: true,
    },
  },
  {
    type: "function",
    function: {
      name: "apply_match_rule",
      description:
        "Apply Stockroom's match rule to one open invoice and get its label (match, mismatch or needs_a_person) and the reasons. The rule is computed in code: always use this label, never work one out yourself.",
      parameters: {
        type: "object",
        properties: {
          invoice_number: { type: "string", description: "The invoice number exactly as list_open_invoices gives it." },
        },
        required: ["invoice_number"],
        additionalProperties: false,
      },
      strict: true,
    },
  },
];

/** What a tool returns: text for the model, and whether it failed. */
export interface ToolOutcome {
  content: string;
  isError: boolean;
}

export type ToolRunner = (name: string, rawArgs: string) => Promise<ToolOutcome>;

/** Builds the tool runner for one company. Failures come back as isError, never as a throw. */
export function makeToolRunner(_data: CompanyData): ToolRunner {
  throw new Error("Not implemented yet: written after the tests are reviewed.");
}
