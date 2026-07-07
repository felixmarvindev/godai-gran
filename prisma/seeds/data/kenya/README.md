# Kenya administrative locations (seed data)

## Sources

| Level                | Source                                                                                                                        | File                                |
| -------------------- | ----------------------------------------------------------------------------------------------------------------------------- | ----------------------------------- |
| Counties             | [kmacharia/kenyanCounties](https://github.com/kmacharia/kenyanCounties)                                                       | `county.csv`                        |
| Sub-counties (admin) | [kmacharia/kenyanCounties](https://github.com/kmacharia/kenyanCounties)                                                       | `subcounties.csv`                   |
| Wards                | [samAricha/Counties-County-Sub-county-wards-in-Kenya](https://github.com/samAricha/Counties-County-Sub-county-wards-in-Kenya) | `counties-constituencies-wards.csv` |

Wards are linked to sub-counties by matching **constituency** names (samAricha) to administrative sub-county names (kmacharia) within the same county code. Unmatched constituencies are inserted as additional level-2 rows so every ward has a parent.

## CSV formats

**county.csv** — `{code},{name}` (no header; code 1–47)

**subcounties.csv** — `{county_code},{county_name},{subcounty_name}` (no header)

**counties-constituencies-wards.csv** — `id,County,Constituency_name,Ward` (header row; ward rows use numeric county code in column 2)

## Refresh

```bash
curl -o prisma/seeds/data/kenya/county.csv \
  https://raw.githubusercontent.com/kmacharia/kenyanCounties/master/src/counties/county.csv
curl -o prisma/seeds/data/kenya/subcounties.csv \
  https://raw.githubusercontent.com/kmacharia/kenyanCounties/master/src/subcounties/subcounties.csv
curl -o prisma/seeds/data/kenya/counties-constituencies-wards.csv \
  "https://raw.githubusercontent.com/samAricha/Counties-County-Sub-county-wards-in-Kenya/master/list%20of%20counties%2C%20constituencies%2C%20and%20wards.csv"
npm run db:seed
```

## Attribution

Verify against official IEBC/KNBS sources before production USSD pagination UAT. Constituencies and administrative sub-counties may differ in edge cases.
