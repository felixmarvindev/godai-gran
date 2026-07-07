# Godai USSD Menu Architecture

One seamless journey — users should not feel like separate products.

## Top-level menu (ecosystem)

```
GODAI USSD (*384#)
├── Learn Skills (GRAN)
├── Run Business (SME Ops)      ← canonical USSD label (OQ-01 resolved 2026-07-04; legacy PDF: "Farm Better")
├── Find Work (HIREDD)
├── Hire Workers (HIREDD)
├── Access Finance (Cedric)
└── Sell Produce (Mama Fresh)
```

## Phase 1 availability

| Menu item                | Status                                             |
| ------------------------ | -------------------------------------------------- |
| Learn Skills (GRAN)      | **Phase 1 — build**                                |
| Run Business (SME Ops)   | Phase 2 stub — USSD shows "Coming soon" END screen |
| Find Work / Hire Workers | Phase 2 stub — "Coming soon"                       |
| Access Finance           | Phase 2 stub — "Coming soon"                       |
| Sell Produce             | Phase 2 stub — "Coming soon"                       |

Phase 1 dialers not in GRAN enrolment see only **Learn Skills** active; other menu items return a single END screen with support MSISDN.

## GRAN enrollment (3 levels)

**Level 1 — Category**

1. Commercial Farming
2. Agribusiness
3. Financial Literacy
4. Climate Smart Agriculture

**Level 2 — Pathway** (Commercial Farming)

1. Crop Farming
2. Livestock Farming
3. Mixed Farming

**Level 3 — Specialization** (Crop)

1. Soil Health
2. Irrigation
3. Crop Nutrition & Protection
4. Horticulture
5. Flower Farming
6. Cereals & Grains
7. Fruits & Nuts ← Avocado pilot

## SME Ops entry (Phase 2)

**Run Business** → select vertical:

1. Agriculture (Farm Ops)
2. Personal Services (kinyozi, salon)
3. Retail (duka)

Then select persona: **Operator** or **Supplier/POS**.

## Design principle

Same MSISDN, same USSD code, progressive profiling per module — see [data-model-shared-identity.md](./data-model-shared-identity.md).
