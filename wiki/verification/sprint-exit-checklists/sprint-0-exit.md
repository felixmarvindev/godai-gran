# Sprint 0 Exit Checklist

Review in Day 10 Sprint Review. Mirror of `wiki/sprints/sprint-0/exit-criteria.md`.

## Infrastructure & DevOps

- [ ] AWS account active; VPC, RDS, Redis, S3, IAM on staging
- [ ] Domain registered; SSL on ALB
- [ ] Staging `/health` returns 200
- [ ] CI pipeline on PR (lint + TypeScript)
- [ ] CD pipeline deploys staging on merge
- [ ] Grafana dashboard live
- [ ] Secrets in AWS Secrets Manager only

## Codebase & Database

- [ ] GitHub monorepo + branch protection
- [ ] Backend TypeScript + ESLint + Prettier + Husky
- [ ] **18 DB tables** migrated on staging (see database-schema.md)
- [ ] Kenya locations seeded (47 counties)
- [ ] Avocado skeleton seeded (50 lesson stubs, 10 quiz stubs)
- [ ] All devs run docker-compose locally

## Third-party integrations

- [ ] AT sandbox active; USSD shortcode configured
- [ ] USSD webhook — simulator shows "Hello from GRAN"
- [ ] Real SIM USSD test on staging (Safaricom)
- [ ] Live shortcode application submitted
- [ ] SMS Sender ID "GRAN" submitted
- [ ] Meta Business Manager + WA number verified
- [ ] Meta webhook GET challenge passes
- [ ] All 12 WhatsApp templates submitted to Meta

## Discovery & planning

- [ ] 2-day requirements workshop; ADR log updated (ADR-001, ADR-002)
- [ ] Content readiness tracker complete
- [ ] KDPA compliance checklist signed off
- [ ] Sprint 0 risk log compiled
- [ ] Sprint 1 backlog groomed, estimated, assigned
- [ ] Team access: AWS, GitHub, Slack, board, staging API, AT, Meta

**Sprint 0 status:** ☐ NOT STARTED → ☐ IN PROGRESS → ☐ COMPLETE
