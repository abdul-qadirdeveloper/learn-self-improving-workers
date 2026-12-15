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

// Money in paisa, so 0.1% comparisons aren't thrown off by floating point.
const paisa = (rupees: number) => Math.round(rupees * 100);

/** An invoice is "earlier" if it has an earlier date, or the same date and a lower number. */
function isEarlier(a: Invoice, b: Invoice): boolean {
  return a.invoiceDate < b.invoiceDate ||
    (a.invoiceDate === b.invoiceDate && a.invoiceNumber < b.invoiceNumber);
}

export function applyMatchRule({ invoice, po, receipt, otherInvoicesOnPo }: RuleInput): RuleResult {
  const person: string[] = [];
  const mismatch: string[] = [];

  // A document with no PO, or with negative amounts (a credit), needs a person.
  if (invoice.poNumber === null) person.push("No purchase order on this document.");
  if (invoice.total < 0 || invoice.lines.some((l) => l.quantity < 0 || l.unitPrice < 0)) {
    person.push("Negative amounts: this looks like a credit, not an invoice.");
  }
  if (person.length > 0) return { label: "needs_a_person", reasons: person };

  if (!po) return { label: "needs_a_person", reasons: [`Purchase order ${invoice.poNumber} not found.`] };
  if (po.supplierId !== invoice.supplierId) {
    person.push(`Invoice is from ${invoice.supplierId}, but ${po.poNumber} is with ${po.supplierId}.`);
  }
  if (po.status === "closed") person.push(`${po.poNumber} is already closed (fully invoiced and paid).`);
  if (!receipt) person.push(`No goods receipt yet for ${po.poNumber}.`);
  if (person.length > 0) return { label: "needs_a_person", reasons: person };
  // From here on, po and receipt both exist.
  const rcpt = receipt as GoodsReceipt;

  const earlier = otherInvoicesOnPo.filter((o) => o.invoiceNumber !== invoice.invoiceNumber && isEarlier(o, invoice));

  for (const line of invoice.lines) {
    const poLine = po.lines.find((l) => l.sku === line.sku);
    if (!poLine) {
      person.push(`${line.sku} is not on ${po.poNumber}.`);
      continue;
    }
    const received = rcpt.lines.find((l) => l.sku === line.sku)?.quantityReceived ?? 0;

    // Quantity: invoiced must equal received, and received must not exceed the PO.
    if (line.quantity > received) {
      mismatch.push(`${line.sku}: billed ${line.quantity}, received ${received}.`);
    } else if (line.quantity < received) {
      person.push(`${line.sku}: billed ${line.quantity}, but ${received} received (part billing?).`);
    }
    if (received > poLine.quantity) {
      person.push(`${line.sku}: received ${received}, more than the ${poLine.quantity} ordered.`);
    }

    // Price: equal or lower is fine; over the PO amount by more than 0.1% needs a person.
    const billed = paisa(line.quantity * line.unitPrice);
    const atPoPrice = paisa(line.quantity * poLine.unitPrice);
    if (billed > atPoPrice && billed - atPoPrice > atPoPrice * PRICE_TOLERANCE) {
      const pct = (((billed - atPoPrice) / atPoPrice) * 100).toFixed(1);
      person.push(`${line.sku}: price ${line.unitPrice} vs PO ${poLine.unitPrice} (${pct}% over).`);
    }

    // Already billed: earlier invoices on this PO plus this one must not exceed what was received.
    const billedBefore = earlier
      .flatMap((o) => o.lines)
      .filter((l) => l.sku === line.sku)
      .reduce((sum, l) => sum + l.quantity, 0);
    if (billedBefore > 0 && billedBefore + line.quantity > received) {
      const nums = earlier.map((o) => o.invoiceNumber).join(", ");
      person.push(`${line.sku}: ${billedBefore} already billed on ${nums}; possible duplicate.`);
    }
  }

  if (person.length > 0) return { label: "needs_a_person", reasons: [...person, ...mismatch] };
  if (mismatch.length > 0) return { label: "mismatch", reasons: mismatch };
  return { label: "match", reasons: ["Agrees with the PO and the goods receipt."] };
}
