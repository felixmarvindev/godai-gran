# Module Integration Map

## Flywheel

```
Learn (GRAN) → Operate (SME Ops) → Finance (Cedric) → Work (HIREDD) → Sell (Mama Fresh)
                        ↑                                        |
                        └──── Supplier POS + embedded credit ────┘
```

## Module summary

| Module     | Phase | Input from                    | Output to                             |
| ---------- | ----- | ----------------------------- | ------------------------------------- |
| GRAN       | 1     | Registration                  | Certificates, skills profile          |
| SME Ops    | 2     | GRAN cert, registration       | Operational data, transaction history |
| Cedric     | 2     | GRAN completion, SME Ops data | Credit eligibility, disbursement      |
| HIREDD     | 2     | GRAN certificates             | Job matching, applications            |
| Mama Fresh | 2     | Farm Ops harvest data         | Market listings, sales                |

## Key integration points

### GRAN → HIREDD

- Course completion auto-creates/updates HIREDD profile
- Skills acquired list from certifications
- Job recommendations based on completed courses

### GRAN → SME Ops

- Certified farmers prompted to log farm activities
- Progressive profiling: farm size, enterprise type

### SME Ops → Cedric

- Transaction history at agro-shop/salon supplier POS
- Repayment signals from harvest logs or daily takings
- Credit check at POS checkout

### SME Ops → Mama Fresh

- Harvest records → produce listing eligibility

## Data shared across modules

- MSISDN (identity)
- Location (county, ward)
- User type / vertical
- Certification status
- Operational metrics (per vertical)

## Channel consistency

All modules accessible via same `*384#` — menu routing only.
