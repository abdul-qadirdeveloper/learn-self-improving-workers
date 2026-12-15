// Loads one company's seed data. The company comes from the command line,
// never from the model, and only that company's folder is ever opened.
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { z } from "zod";

export const DEFAULT_DATA_DIR = fileURLToPath(new URL("../data", import.meta.url));

const PoLine = z.object({
  sku: z.string(),
  description: z.string(),
  unit: z.string(),
  quantity: z.number(),
  unitPrice: z.number(),
});
export const PurchaseOrder = z.object({
  poNumber: z.string(),
  supplierId: z.string(),
  orderDate: z.string(),
  status: z.enum(["open", "closed"]),
  currency: z.string(),
  lines: z.array(PoLine),
  total: z.number(),
});
export const GoodsReceipt = z.object({
  receiptNumber: z.string(),
  poNumber: z.string(),
  supplierId: z.string(),
  receivedDate: z.string(),
  lines: z.array(z.object({ sku: z.string(), quantityReceived: z.number() })),
});
export const Invoice = z.object({
  invoiceNumber: z.string(),
  supplierId: z.string(),
  poNumber: z.string().nullable(),
  invoiceDate: z.string(),
  currency: z.string(),
  status: z.enum(["open", "paid"]),
  documentTitle: z.string().optional(),
  note: z.string().optional(),
  lines: z.array(
    z.object({ sku: z.string(), description: z.string(), quantity: z.number(), unitPrice: z.number() }),
  ),
  total: z.number(),
});
const Supplier = z.object({
  supplierId: z.string(),
  name: z.string(),
  city: z.string(),
  paymentTermsDays: z.number(),
});
const Company = z.object({ slug: z.string(), name: z.string(), currency: z.string() });

export type PurchaseOrder = z.infer<typeof PurchaseOrder>;
export type GoodsReceipt = z.infer<typeof GoodsReceipt>;
export type Invoice = z.infer<typeof Invoice>;

export interface CompanyData {
  company: z.infer<typeof Company>;
  suppliers: z.infer<typeof Supplier>[];
  purchaseOrders: PurchaseOrder[];
  goodsReceipts: GoodsReceipt[];
  invoices: Invoice[];
}

export type ReadJson = (path: string) => unknown;
const readJsonFromDisk: ReadJson = (path) => JSON.parse(readFileSync(path, "utf8"));

/** The company slugs that exist: one folder each under data/. */
export function listCompanies(dataDir = DEFAULT_DATA_DIR): string[] {
  return readdirSync(dataDir, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name);
}

export function loadCompany(
  slug: string,
  options: { dataDir?: string; readJson?: ReadJson } = {},
): CompanyData {
  const dataDir = options.dataDir ?? DEFAULT_DATA_DIR;
  const readJson = options.readJson ?? readJsonFromDisk;
  // Only a known folder name is accepted, so "../lahore-traders" can't slip through.
  if (!/^[a-z0-9-]+$/.test(slug) || !listCompanies(dataDir).includes(slug)) {
    throw new Error(`Unknown company "${slug}". Known: ${listCompanies(dataDir).join(", ")}`);
  }
  const file = (name: string) => readJson(join(dataDir, slug, name));
  return {
    company: Company.parse(file("company.json")),
    suppliers: z.array(Supplier).parse(file("suppliers.json")),
    purchaseOrders: z.array(PurchaseOrder).parse(file("purchase-orders.json")),
    goodsReceipts: z.array(GoodsReceipt).parse(file("goods-receipts.json")),
    invoices: z.array(Invoice).parse(file("invoices.json")),
  };
}
