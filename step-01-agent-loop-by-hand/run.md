# Step 01: one real triage

- **Date:** 15 December 2026, about 7:30 PM Pakistan time
- **Command:** `npm run triage -- --company karachi-foods`
- **Model:** `gemini-4-hydrogen` on the Gemini free API, through its OpenAI-compatible endpoint (see NOTES.md, Decisions)
- **Result:** stopped on `end_turn` after 3 turns (3 model calls, 14 tool calls)

## Request ids

| Turn | finish_reason | Tool calls | Request id |
| --- | --- | --- | --- |
| 1 | `tool_calls` | 1 (`list_open_invoices`) | `X08ha_nlKpb6xN8P8IHt2Q0` |
| 2 | `tool_calls` | 13 (`apply_match_rule`, one per open invoice) | `ZU8ha6b1ONGEkdUP--OV2A0` |
| 3 | `stop` | 0 | `ak8ha-OOBtqrkdUPnrTt-AE` |

## The triage, as the worker printed it

```text
CP-2210 | match | Agrees with the PO and the goods receipt.
MEO-7781 | match | Agrees with the PO and the goods receipt.
IRM-5604 | needs a person | RICE-BAS-25: price 10388 vs PO 9800 (6.0% over).
SSC/26/0977 | mismatch | SPC-CHL-1: billed 80, received 72.
CP-2251 | match | Agrees with the PO and the goods receipt.
CP-2263 | needs a person | PKG-BOX-M: 800 already billed on CP-2251; possible duplicate.
MEO-7850 | needs a person | OIL-CAN-16: price 8935.6 vs PO 8900 (0.4% over).
IRM-5688 | match | Agrees with the PO and the goods receipt.
SSC/26/1034 | match | Agrees with the PO and the goods receipt.
CP-2299 | needs a person | No goods receipt yet for PO-KF-0011.
MEO-7902 | match | Agrees with the PO and the goods receipt.
IRM-5741 | match | Agrees with the PO and the goods receipt.
MEO-CA-0044 | needs a person | No purchase order on this document; negative amounts look like a credit, not an invoice.
```

Totals: 7 match, 1 mismatch, 5 needs a person, for 13 open invoices.

## Planted problems found

All six planted problems for Karachi Foods (`data/README-seed.md`) were found, and every label agrees with my match rule and with `test/rule.test.ts`:

| Planted problem | Invoice | Label |
| --- | --- | --- |
| Unit price changed (6% over) | `IRM-5604` | needs a person |
| Short shipment (billed 80, received 72) | `SSC/26/0977` | mismatch |
| Sent twice under a new number | `CP-2263` | needs a person |
| Credit on the supplier's own form | `MEO-CA-0044` | needs a person |
| Small variance (0.4% over, above my 0.1% tolerance) | `MEO-7850` | needs a person |
| No goods receipt yet | `CP-2299` | needs a person |

## Notes

- The model called `apply_match_rule` for every open invoice in one turn (13 tool calls in parallel), and the loop sent back 13 results, one per call id.
- The labels come from code (`src/rule.ts`), not from the model; the model gathered and reported them.
- An earlier attempt the same evening on `gemini-3.8-flash` failed with `503 UNAVAILABLE` (high demand) before turn 1. See NOTES.md, Failures seen.
