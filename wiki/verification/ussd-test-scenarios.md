# USSD Test Scenarios

| ID | Scenario | Expected | Priority |
|----|----------|----------|----------|
| TC-01 | New user completes registration + OTP | User created; WA welcome | P1 |
| TC-02 | User enrols in Avocado course | Enrolment + WA confirm | P1 |
| TC-03 | Lesson 1 delivered Day 1 | lesson_log delivered_at | P1 |
| TC-04 | User replies 1 to lesson | read_confirmed_at set | P1 |
| TC-05 | User pulls lesson via USSD | ≤5 screens | P1 |
| TC-06 | Quiz unlocked after lesson 5 | Notification sent | P1 |
| TC-07 | Quiz pass 4/5 | Week advances | P1 |
| TC-08 | Quiz fail then retake pass | Week advances; 2 attempts max | P1 |
| TC-09 | Quiz fail twice | Week blocked; admin notify | P2 |
| TC-10 | Assignment DONE | submitted=true | P1 |
| TC-11 | My Progress accuracy | Matches DB state | P1 |
| TC-12 | Session timeout mid-registration | Graceful re-entry | P2 |
| TC-13 | Duplicate MSISDN registration | Error message | P1 |
| TC-14 | Invalid National ID | Retry prompt | P1 |
| TC-15 | Returning user skip registration | Main menu or enrolment | P1 |
| TC-16 | STOP pauses lessons | status=paused | P2 |
| TC-17 | Certificate eligibility | PDF + code | P1 |
| TC-18 | County pagination (>7 counties) | More... works | P2 |
| TC-19 | SMS fallback user | SMS lesson not WA | P1 |
| TC-20 | Real SIM Safaricom + Airtel | OTP works both | P1 |

Gate 4 UAT: ≥95% pass; zero P1/P2 open.
