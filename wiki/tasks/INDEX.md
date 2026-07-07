# Task Index

Master registry. Update status when work progresses.

| ID    | Title                                                                     | Phase/Sprint | Status  | Depends on | Spec link                      | Notes |
| ----- | ------------------------------------------------------------------------- | ------------ | ------- | ---------- | ------------------------------ | ----- |
| S0-01 | Project kickoff meeting (all team)                                        | Sprint 0     | pending | —          | wiki/sprints/sprint-0/tasks.md | E-01  |
| S0-02 | Create project management board (Jira/Linear/Notion)                      | Sprint 0     | pending | —          | wiki/sprints/sprint-0/tasks.md | E-01  |
| S0-03 | Set up team communication (Slack workspace + channels)                    | Sprint 0     | pending | —          | wiki/sprints/sprint-0/tasks.md | E-01  |
| S0-04 | Define team roles, responsibilities & RACI matrix                         | Sprint 0     | pending | —          | wiki/sprints/sprint-0/tasks.md | E-01  |
| S0-05 | Schedule recurring ceremonies (daily standup, sprint review)              | Sprint 0     | pending | —          | wiki/sprints/sprint-0/tasks.md | E-01  |
| S0-06 | Share and align all team members on dev documentation v1.0                | Sprint 0     | pending | —          | wiki/sprints/sprint-0/tasks.md | E-01  |
| S0-07 | Create and configure AWS account (or GCP)                                 | Sprint 0     | pending | —          | wiki/sprints/sprint-0/tasks.md | E-02  |
| S0-08 | Set up VPC, subnets, security groups                                      | Sprint 0     | pending | —          | wiki/sprints/sprint-0/tasks.md | E-02  |
| S0-09 | Provision RDS PostgreSQL instance (staging)                               | Sprint 0     | pending | —          | wiki/sprints/sprint-0/tasks.md | E-02  |
| S0-10 | Provision ElastiCache Redis instance (staging)                            | Sprint 0     | pending | —          | wiki/sprints/sprint-0/tasks.md | E-02  |
| S0-11 | Create S3 buckets (certificates, assets, backups)                         | Sprint 0     | pending | —          | wiki/sprints/sprint-0/tasks.md | E-02  |
| S0-12 | Set up IAM roles and policies (least-privilege)                           | Sprint 0     | pending | —          | wiki/sprints/sprint-0/tasks.md | E-02  |
| S0-13 | Register domain name (e.g., api.godai.africa)                             | Sprint 0     | pending | —          | wiki/sprints/sprint-0/tasks.md | E-02  |
| S0-14 | Configure SSL certificate (ACM / Let's Encrypt)                           | Sprint 0     | pending | —          | wiki/sprints/sprint-0/tasks.md | E-02  |
| S0-15 | Create Africa's Talking account and fund sandbox                          | Sprint 0     | pending | —          | wiki/sprints/sprint-0/tasks.md | E-03  |
| S0-16 | Create USSD application on AT dashboard, get sandbox shortcode            | Sprint 0     | pending | —          | wiki/sprints/sprint-0/tasks.md | E-03  |
| S0-17 | Configure AT webhook callback URL for USSD sessions                       | Sprint 0     | pending | —          | wiki/sprints/sprint-0/tasks.md | E-03  |
| S0-18 | Submit request for live USSD shortcode (AT production)                    | Sprint 0     | pending | —          | wiki/sprints/sprint-0/tasks.md | E-03  |
| S0-19 | Create Meta Business Manager account                                      | Sprint 0     | pending | —          | wiki/sprints/sprint-0/tasks.md | E-03  |
| S0-20 | Set up WhatsApp Business API via Meta Cloud API                           | Sprint 0     | pending | —          | wiki/sprints/sprint-0/tasks.md | E-03  |
| S0-21 | Verify WhatsApp business phone number                                     | Sprint 0     | pending | —          | wiki/sprints/sprint-0/tasks.md | E-03  |
| S0-22 | Submit all 12 WhatsApp message templates for Meta approval                | Sprint 0     | pending | —          | wiki/sprints/sprint-0/tasks.md | E-03  |
| S0-23 | Configure Meta webhook (verify token, subscribe to message events)        | Sprint 0     | pending | —          | wiki/sprints/sprint-0/tasks.md | E-03  |
| S0-24 | Set up AT SMS sender ID (for SMS fallback)                                | Sprint 0     | pending | —          | wiki/sprints/sprint-0/tasks.md | E-03  |
| S0-25 | Create GitHub organisation and project repository                         | Sprint 0     | pending | —          | wiki/sprints/sprint-0/tasks.md | E-04  |
| S0-26 | Set up monorepo structure (backend / admin-web / docs)                    | Sprint 0     | pending | —          | wiki/sprints/sprint-0/tasks.md | E-04  |
| S0-27 | Initialise Node.js backend project (Express, TypeScript)                  | Sprint 0     | done    | —          | wiki/sprints/sprint-0/tasks.md | E-04  |
| S0-28 | Initialise Next.js admin web project (TypeScript + TailwindCSS)           | Sprint 0     | pending | —          | wiki/sprints/sprint-0/tasks.md | E-04  |
| S0-29 | Configure ESLint, Prettier, Husky pre-commit hooks                        | Sprint 0     | done    | —          | wiki/sprints/sprint-0/tasks.md | E-04  |
| S0-30 | Create .env template and secrets management (AWS Secrets Manager)         | Sprint 0     | pending | —          | wiki/sprints/sprint-0/tasks.md | E-04  |
| S0-31 | Set up branch strategy (main / staging / develop + feature branches)      | Sprint 0     | pending | —          | wiki/sprints/sprint-0/tasks.md | E-04  |
| S0-32 | Write initial README with local dev setup instructions                    | Sprint 0     | pending | —          | wiki/sprints/sprint-0/tasks.md | E-04  |
| S0-33 | Write GitHub Actions workflow — CI (lint + test on PR)                    | Sprint 0     | done    | —          | wiki/sprints/sprint-0/tasks.md | E-05  |
| S0-34 | Write GitHub Actions workflow — CD (deploy to staging on merge)           | Sprint 0     | done    | —          | wiki/sprints/sprint-0/tasks.md | E-05  |
| S0-35 | Dockerise backend service (Dockerfile + docker-compose)                   | Sprint 0     | done    | —          | wiki/sprints/sprint-0/tasks.md | E-05  |
| S0-36 | Set up staging ECS service and task definition                            | Sprint 0     | pending | —          | wiki/sprints/sprint-0/tasks.md | E-05  |
| S0-37 | Configure Grafana + CloudWatch monitoring baseline                        | Sprint 0     | pending | —          | wiki/sprints/sprint-0/tasks.md | E-05  |
| S0-38 | Verify end-to-end staging deployment — Hello World API returns 200        | Sprint 0     | pending | —          | wiki/sprints/sprint-0/tasks.md | E-05  |
| S0-39 | Write all database migration files (schema from dev documentation)        | Sprint 0     | done    | —          | wiki/sprints/sprint-0/tasks.md | E-06  |
| S0-40 | Run migrations on staging RDS instance                                    | Sprint 0     | pending | —          | wiki/sprints/sprint-0/tasks.md | E-06  |
| S0-41 | Seed database with Kenya location data (47 Counties, Sub-counties, Wards) | Sprint 0     | done    | —          | wiki/sprints/sprint-0/tasks.md | E-06  |
| S0-42 | Seed Avocado Course skeleton (course, 10 weeks, 50 lesson stubs)          | Sprint 0     | done    | —          | wiki/sprints/sprint-0/tasks.md | E-06  |
| S0-43 | Seed database with 10 quiz stubs (question placeholders)                  | Sprint 0     | done    | —          | wiki/sprints/sprint-0/tasks.md | E-06  |
| S0-44 | Run 2-day requirements discovery workshop                                 | Sprint 0     | pending | —          | wiki/sprints/sprint-0/tasks.md | E-07  |
| S0-45 | Content readiness review — confirm all 50 lessons ready                   | Sprint 0     | pending | —          | wiki/sprints/sprint-0/tasks.md | E-07  |
| S0-46 | Legal review — Kenya Data Protection Act compliance checklist             | Sprint 0     | pending | —          | wiki/sprints/sprint-0/tasks.md | E-07  |
| S0-47 | Compile and document Sprint 0 risk log                                    | Sprint 0     | pending | —          | wiki/sprints/sprint-0/tasks.md | E-07  |
| S0-48 | Sprint 0 review & retrospective + Sprint 1 planning session               | Sprint 0     | pending | —          | wiki/sprints/sprint-0/tasks.md | E-07  |
| S0-49 | Draft all 12 WhatsApp message templates                                   | Sprint 0     | pending | —          | wiki/sprints/sprint-0/tasks.md | E-08  |
| S0-50 | Review templates for Meta policy compliance                               | Sprint 0     | pending | —          | wiki/sprints/sprint-0/tasks.md | E-08  |
| S0-51 | Submit templates via Meta Business Manager for approval                   | Sprint 0     | pending | —          | wiki/sprints/sprint-0/tasks.md | E-08  |
| S0-52 | Track template approval status daily; resubmit rejected templates         | Sprint 0     | pending | —          | wiki/sprints/sprint-0/tasks.md | E-08  |
| S0-53 | Wire Spectral CI for OpenAPI in monorepo root                             | Sprint 0     | done    | S0-25      | wiki/sprints/sprint-0/tasks.md | E-09  |
| S0-54 | Add dependency-cruiser boundary rules per ADR-003                         | Sprint 0     | done    | S0-26      | wiki/sprints/sprint-0/tasks.md | E-09  |
| S0-55 | Create wiki/adr/ index README linking ADR-001–007                         | Sprint 0     | pending | —          | wiki/sprints/sprint-0/tasks.md | E-09  |
| S0-56 | Implement docker-compose (postgres + redis)                               | Sprint 0     | done    | S0-27      | wiki/sprints/sprint-0/tasks.md | E-04  |
| S0-57 | Scaffold ChannelGateway interface (no provider logic)                     | Sprint 0     | done    | S0-27      | wiki/sprints/sprint-0/tasks.md | E-09  |
| S0-58 | Seed verticals table with farm-ops row                                    | Sprint 0     | done    | S0-39      | wiki/sprints/sprint-0/tasks.md | E-06  |
