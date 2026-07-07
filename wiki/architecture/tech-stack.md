# Technology Stack

| Layer        | Technology                             | Notes                                                      |
| ------------ | -------------------------------------- | ---------------------------------------------------------- |
| Mobile app   | React Native                           | Phase 2                                                    |
| Admin web    | Next.js + TypeScript + TailwindCSS     | Phase 1 CMS                                                |
| Backend API  | Node.js (Express) + TypeScript         | REST; JWT — see [ADR-004](../adr/ADR-004-runtime-stack.md) |
| USSD         | Africa's Talking gateway               | Sandbox → production                                       |
| Database     | PostgreSQL + Redis                     | ACID + session cache                                       |
| Storage      | AWS S3                                 | Certificates, assets                                       |
| Mobile money | M-Pesa Daraja, Airtel Money            | Phase 2                                                    |
| Hosting      | AWS (Docker/ECS)                       | Staging + production                                       |
| CI/CD        | GitHub Actions                         | Lint, test, deploy                                         |
| Monitoring   | Grafana + CloudWatch                   | Uptime, errors                                             |
| Queue        | BullMQ on Redis (pilot) → SQS at scale | See [ADR-006](../adr/ADR-006-message-queue.md)             |
| WhatsApp     | Meta Cloud API                         | Twilio alternative                                         |
| Validation   | Zod                                    | API input validation                                       |
| Migrations   | Prisma                                 | 23 tables per database-schema.md                           |

## Local development

- `docker-compose`: backend + postgres + redis
- `.env.example` for all secrets (production: AWS Secrets Manager)

## Base API URL

`https://api.godai.africa/v1` (staging: `https://staging-api.godai.africa`)
