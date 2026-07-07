# SME Ops — Overview

**Canonical name** for the cross-vertical operations module. Source PDFs call this "Farm Better" / "Farm Ops" — agriculture is one **vertical**, not the whole module.

## Purpose

Daily business operations logging for **all SME types** — under 60 seconds per action where possible (USSD-first).

## Verticals

| Vertical          | Doc                                                    |
| ----------------- | ------------------------------------------------------ |
| Agriculture       | [verticals/farm-ops.md](./verticals/farm-ops.md)       |
| Personal services | [verticals/service-ops.md](./verticals/service-ops.md) |
| Retail            | [verticals/retail-ops.md](./verticals/retail-ops.md)   |

## Two-persona pattern

| Persona            | Description                                                    |
| ------------------ | -------------------------------------------------------------- |
| **Operator**       | Business owner (farmer, salon owner, shopkeeper)               |
| **Supplier / POS** | Sells inputs or products to operators (agro-shop, distributor) |

## Phase

**Phase 2** — stubs only. No implementation tasks until Phase 1 GRAN ships.

## Godai menu entry

**Run Business** (proposed) → vertical → persona routing. See [ussd-menu-preview.md](./ussd-menu-preview.md).

## Dependencies

- GRAN registration (MSISDN identity)
- Cedric for [embedded-finance-hooks.md](./embedded-finance-hooks.md)
