// Checks my match rule against every planted problem in data/README-seed.md.
import { describe, expect, it } from "vitest";
import { loadCompany } from "../src/data.js";
import { makeToolRunner } from "../src/tools.js";

async function labels(company: string) {
  const data = loadCompany(company);
  const runTool = makeToolRunner(data);
  const out: Record<string, string> = {};
  for (const inv of data.invoices.filter((i) => i.status === "open")) {
    const res = await runTool("apply_match_rule", JSON.stringify({ invoice_number: inv.invoiceNumber }));
    out[inv.invoiceNumber] = JSON.parse(res.content).label;
  }
  return out;
}

describe("match rule on Karachi Foods", () => {
  const company = "karachi-foods";

  it.each([
    ["IRM-5604", "needs_a_person"], // price 6% over
    ["SSC/26/0977", "mismatch"], // billed 80, received 72
    ["CP-2251", "match"], // the first of the pair
    ["CP-2263", "needs_a_person"], // sent twice
    ["MEO-CA-0044", "needs_a_person"], // credit on own form
    ["MEO-7850", "needs_a_person"], // 0.4% over, above the 0.1% tolerance
    ["CP-2299", "needs_a_person"], // no goods receipt
    ["CP-2210", "match"],
    ["MEO-7781", "match"],
  ])("%s is %s", async (inv, label) => expect((await labels(company))[inv]).toBe(label));
  it("labels every other open invoice a match", async () => {
    expect(Object.values(await labels(company)).filter((x) => x === "match")).toHaveLength(7);
  });
});

describe("match rule on Lahore Traders", () => {
  const company = "lahore-traders";

  it.each([
    ["STH-0452", "needs_a_person"], // price 12% over
    ["AHS-INV-1209", "mismatch"], // billed 300, received 240
    ["PFM-30202", "match"],
    ["PFM-30219", "needs_a_person"], // sent twice
    ["GD-RTN-0019", "needs_a_person"], // credit on own form
    ["GD-26-342", "mismatch"], // one carton short
  ])("%s is %s", async (inv, label) => expect((await labels(company))[inv]).toBe(label));
  it("labels every other open invoice a match", async () => {
    expect(Object.values(await labels(company)).filter((x) => x === "match")).toHaveLength(8);
  });
});
