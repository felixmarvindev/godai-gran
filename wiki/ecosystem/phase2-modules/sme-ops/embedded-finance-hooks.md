# Embedded Finance Hooks (Cedric integration)

Integration points between **SME Ops** and **Cedric** finance module.

## Trigger points

| Event                                 | Finance action                   |
| ------------------------------------- | -------------------------------- |
| GRAN certification complete           | Eligibility flag on user profile |
| N days of farm/service logs           | Credit limit pre-qualification   |
| POS sale at agro-shop/salon supplier  | Offer input credit at checkout   |
| Harvest logged (farm)                 | Seasonal repayment schedule      |
| 30-day positive takings trend (salon) | Working capital offer            |

## Data passed to Cedric

- MSISDN, user ID
- Vertical + persona
- Transaction history summary
- Certification status
- Repayment capacity signals (ops data)

## Repayment signals

| Vertical | Signal                           |
| -------- | -------------------------------- |
| Farm     | Harvest date, volume, sale price |
| Salon    | Weekly takings trend             |
| Retail   | Sales velocity                   |

## Phase

Phase 2 — API contracts TBD at Cedric module design.

## Stakeholder note

> Embedded finance is especially viable for the supplier category. — Izaq Kamau, Jun 2026
