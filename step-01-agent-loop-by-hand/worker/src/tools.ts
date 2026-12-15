// The worker's four read-only tools: what the model sees (definitions) and
// what our code does (handlers). Every handler reads only the company the
// run was started for; no tool takes a company from the model.
import type OpenAI from "openai";
import { z } from "zod";
import type { CompanyData } from "./data.js";
import { applyMatchRule } from "./rule.js";

type ToolDef = OpenAI.Chat.Completions.ChatCompletionFunctionTool;

const PoNumberArgs = z.strictObject({ po_number: z.string().min(1) });
const InvoiceNumberArgs = z.strictObject({ invoice_number: z.string().min(1) });
const NoArgs = z.strictObject({});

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

class ToolError extends Error {}

/** Builds the tool runner for one company. Failures come back as isError, never as a throw. */
export function makeToolRunner(data: CompanyData): ToolRunner {
  const openInvoices = () => data.invoices.filter((i) => i.status === "open");
  const findPo = (n: string) => data.purchaseOrders.find((p) => p.poNumber === n);
  const findReceipt = (n: string) => data.goodsReceipts.find((r) => r.poNumber === n);

  const handlers: Record<string, (args: unknown) => unknown> = {
    list_open_invoices: (args) => {
      NoArgs.parse(args);
      return openInvoices().map((i) => ({
        invoiceNumber: i.invoiceNumber,
        supplierId: i.supplierId,
        poNumber: i.poNumber,
        invoiceDate: i.invoiceDate,
        total: i.total,
        ...(i.documentTitle ? { documentTitle: i.documentTitle } : {}),
      }));
    },
    get_purchase_order: (args) => {
      const { po_number } = PoNumberArgs.parse(args);
      const po = findPo(po_number);
      if (!po) throw new ToolError(`No purchase order ${po_number} for this company.`);
      return po;
    },
    get_goods_receipt: (args) => {
      const { po_number } = PoNumberArgs.parse(args);
      const receipt = findReceipt(po_number);
      if (!receipt) throw new ToolError(`No goods receipt yet for ${po_number}.`);
      return receipt;
    },
    apply_match_rule: (args) => {
      const { invoice_number } = InvoiceNumberArgs.parse(args);
      const invoice = openInvoices().find((i) => i.invoiceNumber === invoice_number);
      if (!invoice) throw new ToolError(`No open invoice ${invoice_number} for this company.`);
      const po = invoice.poNumber ? findPo(invoice.poNumber) : undefined;
      const receipt = invoice.poNumber ? findReceipt(invoice.poNumber) : undefined;
      const otherInvoicesOnPo = openInvoices().filter(
        (i) => i.poNumber !== null && i.poNumber === invoice.poNumber && i.invoiceNumber !== invoice.invoiceNumber,
      );
      return { invoiceNumber: invoice.invoiceNumber, ...applyMatchRule({ invoice, po, receipt, otherInvoicesOnPo }) };
    },
  };

  return async (name, rawArgs) => {
    try {
      const handler = handlers[name];
      if (!handler) throw new ToolError(`Unknown tool "${name}".`);
      let args: unknown;
      try {
        args = rawArgs.trim() === "" ? {} : JSON.parse(rawArgs);
      } catch {
        throw new ToolError(`Arguments are not valid JSON: ${rawArgs}`);
      }
      return { content: JSON.stringify(handler(args)), isError: false };
    } catch (err) {
      const message =
        err instanceof z.ZodError ? `Invalid arguments: ${z.prettifyError(err)}` : (err as Error).message;
      // OpenAI's format has no is_error field, so the failure travels in the content.
      return { content: JSON.stringify({ is_error: true, message }), isError: true };
    }
  };
}
