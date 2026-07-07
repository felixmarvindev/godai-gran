# Sprint 0 Exit Criteria

Sprint 0 complete only when **ALL** items confirmed in Day 10 review.

## Infrastructure & DevOps

- [ ] AWS staging: VPC, RDS, Redis, S3, IAM
- [ ] Domain + SSL on ALB
- [ ] `/health` returns 200 on staging
- [ ] CI on every PR (lint + TypeScript)
- [ ] CD deploys staging on merge
- [ ] Grafana baseline metrics
- [ ] Secrets in AWS Secrets Manager only

## Codebase & Database

- [ ] Monorepo with branch protection
- [ ] Backend TypeScript + ESLint + Husky
- [ ] **23 tables** migrated on staging (see [database-schema.md](../../architecture/database-schema.md))
- [ ] Kenya locations seeded
- [ ] Avocado course skeleton seeded
- [ ] docker-compose works for all devs

## Integrations

- [ ] AT sandbox USSD active
- [ ] USSD webhook "Hello from GRAN" in simulator
- [ ] Real SIM USSD test on staging
- [ ] Live shortcode application submitted
- [ ] SMS Sender ID "GRAN" submitted
- [ ] Meta WhatsApp number verified
- [ ] Meta webhook verified
- [ ] 12 WhatsApp templates submitted

## Discovery & Planning

- [ ] 2-day workshop complete; ADR log updated (`wiki/adr/ADR-001`, `ADR-002`)
- [ ] Content readiness tracker complete
- [ ] KDPA checklist signed off
- [ ] Risk log compiled
- [ ] Sprint 1 backlog groomed and assigned
- [ ] All team access: AWS, GitHub, Slack, board, AT, Meta

See full checklist: [verification/sprint-exit-checklists/sprint-0-exit.md](../../verification/sprint-exit-checklists/sprint-0-exit.md)
