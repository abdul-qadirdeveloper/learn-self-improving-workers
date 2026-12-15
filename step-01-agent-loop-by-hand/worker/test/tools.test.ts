// The four tools on real seed data for one company.
import { describe, expect, it } from "vitest";
import { loadCompany } from "../src/data.js";
import { makeToolRunner, type ToolRunner } from "../src/tools.js";

// Built inside each test, so a missing piece fails every test instead of skipping them.
const runTool: ToolRunner = (name, args) => makeToolRunner(loadCompany("karachi-foods"))(name, args);
const parse = (s: string) => JSON.parse(s);

describe("tools", () => {
  it("list_open_invoices returns only open invoices", async () => {
    const out = await runTool("list_open_invoices", "{}");
    expect(out.isError).toBe(false);
    const list = parse(out.content) as { invoiceNumber: string }[];
    expect(list).toHaveLength(13);
    expect(list.map((i) => i.invoiceNumber)).not.toContain("IRM-5521"); // paid
  });

  it("get_purchase_order returns the PO with its status", async () => {
    const out = await runTool("get_purchase_order", '{"po_number":"PO-KF-0001"}');
    expect(parse(out.content)).toMatchObject({ poNumber: "PO-KF-0001", status: "closed" });
  });

  it("get_goods_receipt says so when nothing has been received", async () => {
    const out = await runTool("get_goods_receipt", '{"po_number":"PO-KF-0011"}');
    expect(out.isError).toBe(true);
    expect(parse(out.content)).toMatchObject({ is_error: true });
  });

  it("apply_match_rule returns a label and reasons", async () => {
    const out = await runTool("apply_match_rule", '{"invoice_number":"SSC/26/0977"}');
    expect(parse(out.content)).toMatchObject({ invoiceNumber: "SSC/26/0977", label: "mismatch" });
    expect(parse(out.content).reasons.length).toBeGreaterThan(0);
  });

  it.each([
    ["an unknown PO", "get_purchase_order", '{"po_number":"PO-KF-9999"}'],
    ["an unknown invoice", "apply_match_rule", '{"invoice_number":"NOPE-1"}'],
    ["an unknown tool", "pay_invoice", "{}"],
    ["arguments that aren't JSON", "get_purchase_order", "{po_number:"],
    ["a wrong argument type", "get_purchase_order", '{"po_number":7}'],
    ["an extra argument", "get_purchase_order", '{"po_number":"PO-KF-0001","company":"lahore-traders"}'],
  ])("returns is_error, never throws, for %s", async (_label, name, args) => {
    const out = await runTool(name, args);
    expect(out.isError).toBe(true);
    expect(parse(out.content)).toMatchObject({ is_error: true });
  });
});
