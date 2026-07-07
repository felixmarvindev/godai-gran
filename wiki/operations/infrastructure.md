# Infrastructure (IaC)

**Date:** 2026-07-07  
**Default region:** `af-south-1` (Cape Town) — closest AWS region to Kenya  
**OQ-22:** Terraform vs CDK — **recommend Terraform** for 2-person team (declarative, wide hiring pool)

---

## Stack overview

```
Route53 → ALB → ECS Fargate (api + workers)
                  ↓
         RDS PostgreSQL (Multi-AZ at growth tier)
         ElastiCache Redis
         S3 (certs, assets)
         Secrets Manager
         ECR
         CloudWatch + Grafana
```

---

## Terraform modules (implementation repo)

```
infra/
├── modules/
│   ├── vpc/
│   ├── ecs/
│   ├── rds/
│   ├── redis/
│   └── s3/
├── environments/
│   ├── staging/
│   └── production/
└── backend.tf          # S3 state bucket + DynamoDB lock
```

---

## Staging sizing (pilot)

| Resource    | Spec                           |
| ----------- | ------------------------------ |
| VPC         | 2 AZ, public + private subnets |
| ECS API     | 1 task, 512 CPU / 1024 MB      |
| ECS workers | 1 task                         |
| RDS         | db.t4g.micro, Postgres 16      |
| Redis       | cache.t4g.micro                |
| ALB         | HTTPS ACM cert                 |

---

## IAM (least privilege)

| Role                  | Permissions                                           |
| --------------------- | ----------------------------------------------------- |
| ecs-task-api          | RDS connect, Redis, Secrets read, S3 read/write certs |
| ecs-task-worker       | Same + SQS (Phase 2)                                  |
| github-actions-deploy | ECR push, ECS update, passRole                        |
| admin-human           | No prod DB; break-glass via SSO                       |

---

## DNS

| Record                     | Target                           |
| -------------------------- | -------------------------------- |
| `api.godai.africa`         | Production ALB                   |
| `staging-api.godai.africa` | Staging ALB                      |
| `admin.godai.africa`       | Vercel or CloudFront (admin-web) |

---

## Backup

- RDS automated backups: 7 days staging, 30 days production
- S3 versioning on certificates bucket
- Terraform state in encrypted S3

---

## Sandbox vs production (channels)

| Channel  | Staging              | Production                     |
| -------- | -------------------- | ------------------------------ |
| USSD     | AT sandbox shortcode | Live `*384#` (S0-18 lead time) |
| WhatsApp | Meta test number     | Verified business number       |
| SMS      | AT sandbox           | Live sender ID (S0-24)         |

See [channel-ops-playbook.md](./channel-ops-playbook.md).
