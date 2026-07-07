# Acceptance Criteria — Phase 1 MVP

North star journey as Given/When/Then scenarios.

## AS-01 Registration

**Given** a new Safaricom MSISDN  
**When** user dials `*384#` and completes 10 registration screens with valid OTP  
**Then** user record exists with `is_verified=true` and WhatsApp welcome template sent

## AS-02 Enrolment

**Given** a registered user without active enrolment  
**When** user enrols in Commercial Avocado Farming via USSD  
**Then** enrolment record created and `gran_enrolment_confirmation_v1` sent

## AS-03 Lesson delivery

**Given** an active enrolment on a weekday  
**When** scheduler runs at 8:00 AM EAT  
**Then** correct lesson delivered via WhatsApp (or SMS if no WA); `lesson_logs.delivered_at` set

## AS-04 Lesson confirmation

**Given** a delivered lesson  
**When** user replies `1` on WhatsApp  
**Then** `read_confirmed_at` logged; no 3-day reminder for that lesson

## AS-05 USSD lesson pull

**Given** active enrolment  
**When** user selects Read Today's Lesson on USSD  
**Then** lesson displayed across ≤5 screens with pagination

## AS-06 Quiz pass

**Given** week N lessons complete and quiz unlocked  
**When** user scores 4/5 on USSD quiz  
**Then** week N+1 unlocked; `gran_quiz_result_pass_v1` sent

## AS-07 Quiz fail + retake

**Given** first attempt scores <4/5  
**When** user retakes and scores ≥4/5  
**Then** week advances; only 2 attempts allowed total

## AS-08 Assignment

**Given** Friday assignment delivered  
**When** user replies DONE  
**Then** assignment marked submitted for that week

## AS-09 Certification

**Given** 10 weeks complete, all 10 quizzes attempted, ≥7/10 weeks passed at 80%, ≥7/10 assignments submitted, ≥40 lesson confirmations  
**When** eligibility job runs  
**Then** PDF certificate generated, stored S3, delivered via `gran_certificate_delivery_v1`

## AS-09b Certification — not eligible

**Given** a learner with only 6/10 weeks passed at 80% (or <7 assignments, or <40 confirmations)  
**When** eligibility job runs  
**Then** no certificate issued; remedial message sent

## AS-10 Progress

**Given** active learner  
**When** user opens My Progress on USSD  
**Then** accurate week, lesson count, quiz and assignment status shown

## UAT reference

Dev doc TC-01 through TC-10+ — see [ussd-test-scenarios.md](./ussd-test-scenarios.md).
