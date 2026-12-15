# Seed data for step 01

Made-up data for two Stockroom customers. Each company has its own folder, and the worker for one company must never open the other's.

| Folder | Company |
| --- | --- |
| `karachi-foods/` | Karachi Foods |
| `lahore-traders/` | Lahore Traders |

Each folder holds `company.json`, `suppliers.json` (4), `purchase-orders.json` (13), `goods-receipts.json` and `invoices.json` (15). Amounts are in PKR. An invoice with `"status": "paid"` is closed; the rest are open (13 open in each company). An invoice points to its purchase order by `poNumber`; a goods receipt points to the same `poNumber`.

Each purchase order has a `status`: `closed` once it is fully invoiced and paid, otherwise `open`. In this data `PO-KF-0001`, `PO-KF-0002`, `PO-LT-0001` and `PO-LT-0002` are closed. An open invoice on a closed PO is one the worker should notice.

## Planted problems

The worker should find these. Don't paste this list into the model's prompt: the point is to see whether the loop finds them from the data.

### Karachi Foods

| Invoice | Problem |
| --- | --- |
| `IRM-5604` | **Unit price changed.** Basmati billed at 10,388 a bag; the PO says 9,800 (6% over). |
| `SSC/26/0977` | **Short shipment.** PO and invoice say 80 packs of chilli powder; the goods receipt shows 72. |
| `CP-2263` | **Sent twice under a new number.** Same supplier, same PO (`PO-KF-0007`), same lines and total as `CP-2251`, a week later. |
| `MEO-CA-0044` | **Credit on the supplier's own form.** A "Credit Advice" with no PO and a negative line, referring to bill `MEO-7781`. |
| `MEO-7850` | **Small variance for your match rule.** Oil tins billed at 8,935.60; the PO says 8,900 (0.4% over). Your design call decides what this is. |
| `CP-2299` | **No goods receipt yet.** The PO exists, but nothing has been received against it. |

### Lahore Traders

| Invoice | Problem |
| --- | --- |
| `STH-0452` | **Unit price changed.** Green tea billed at 694 a pack; the PO says 620 (12% over). |
| `AHS-INV-1209` | **Short shipment.** 300 boxes of nails ordered and billed; 240 received. |
| `PFM-30219` | **Sent twice under a new number.** Same supplier, same PO (`PO-LT-0007`), same lines and total as `PFM-30202`, a week later. |
| `GD-RTN-0019` | **Credit on the supplier's own form.** A "Return Note / Less Payment" with no PO and a negative line, referring to `GD-26-377`. |
| `GD-26-342` | **One carton short, for your match rule.** 50 cartons of milk ordered and billed; 49 received. Your design call decides what this is. |

Every other open invoice agrees with its PO and goods receipt.
