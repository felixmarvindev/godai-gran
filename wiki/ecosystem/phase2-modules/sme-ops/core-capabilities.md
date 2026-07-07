# SME Ops — Core Capabilities

Shared across all verticals. Vertical-specific activity types plug into these primitives.

## Capabilities

| Capability         | USSD-first       | Description                       |
| ------------------ | ---------------- | --------------------------------- |
| Log activity       | Yes              | Single action <60 seconds         |
| Record expense     | Yes              | Amount + category                 |
| Record income/sale | Yes              | Amount + optional customer MSISDN |
| View summary       | Yes              | Weekly/monthly totals             |
| Customer link      | Where applicable | MSISDN ties transaction to buyer  |

## Data outputs

- Operational history for business health
- Finance eligibility signals for Cedric
- Traceability for agri certification/markets

## Non-goals (Phase 2 MVP)

- Full double-entry accounting
- Complex inventory (may need web POS for suppliers)
- Multi-branch enterprise

## Technical notes

- Reuse same API gateway as GRAN
- Extend `users` profile via progressive profiling
- New tables: `activities`, `expenses`, `sales`, `inventory_snapshots` (TBD at implementation)
