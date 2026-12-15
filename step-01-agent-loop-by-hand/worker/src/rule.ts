// The match rule from my design call (NOTES.md, Decisions), in code, so the
// model never does the sums. Pure function: no files, no model, easy to test.
import type { GoodsReceipt, Invoice, PurchaseOrder } from "./data.js";

export type Label = "match" | "mismatch" | "needs_a_person";
export interface RuleResult {
  label: Label;
  reasons: string[];
}

/** Price tolerance: the amount in rupees may be over the PO by this share or less. */
export const PRICE_TOLERANCE = 0.001; // 0.1%

export interface RuleInput {
  invoice: Invoice;
  po: PurchaseOrder | undefined;
  receipt: GoodsReceipt | undefined;
  /** Other invoices on the same PO (open ones), to catch a PO billed twice. */
  otherInvoicesOnPo: Invoice[];
}

export function applyMatchRule(_input: RuleInput): RuleResult {
  throw new Error("Not implemented yet: written after the tests are reviewed.");
}
