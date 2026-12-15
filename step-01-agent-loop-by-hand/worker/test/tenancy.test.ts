import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { DEFAULT_DATA_DIR, loadCompany } from "../src/data.js";
import { makeToolRunner } from "../src/tools.js";

describe("one company per run", () => {
  it("reads only the named company's files", () => {
    const paths: string[] = [];
    loadCompany("karachi-foods", {
      readJson: (p) => {
        paths.push(p);
        return JSON.parse(readFileSync(p, "utf8"));
      },
    });
    expect(paths).toHaveLength(5);
    for (const p of paths) {
      expect(p).toContain("karachi-foods");
      expect(p).not.toContain("lahore-traders");
    }
  });

  it("refuses a company name that isn't a known folder", () => {
    expect(() => loadCompany("../lahore-traders")).toThrow(/Unknown company/);
    expect(() => loadCompany("acme")).toThrow(/Unknown company/);
    expect(DEFAULT_DATA_DIR).toMatch(/data$/);
  });

  it("can't reach another company's records through a tool", async () => {
    const runTool = makeToolRunner(loadCompany("karachi-foods"));
    const po = await runTool("get_purchase_order", '{"po_number":"PO-LT-0001"}');
    const inv = await runTool("apply_match_rule", '{"invoice_number":"STH-0452"}');
    expect(po.isError).toBe(true);
    expect(inv.isError).toBe(true);
  });

  it("takes no company from the model", async () => {
    const runTool = makeToolRunner(loadCompany("karachi-foods"));
    const out = await runTool("list_open_invoices", '{"company":"lahore-traders"}');
    expect(out.isError).toBe(true);
  });
});
