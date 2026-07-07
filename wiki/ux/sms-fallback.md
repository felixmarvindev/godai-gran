# SMS Fallback

Used when WhatsApp is unavailable or user opted out.

## Triggers

- `whatsapp_opted_in = false` at registration
- WhatsApp delivery failure
- User requests "Resend via SMS" on lesson reminder
- OTP verification (always SMS)

## Content rules

- Condense lesson to fit SMS segment limits
- Include USSD pull instruction: `Dial *384# → My Learning`
- Sender ID: **GRAN** (Africa's Talking registration)

## Scheduler logic

```
IF user.whatsapp_opted_in:
  TRY WhatsApp template gran_lesson_delivery_v1
  ON failure → SMS
ELSE:
  SMS
```

## Cost note

Estimate 10,000 SMS/month in quotation reference — monitor in channel ops playbook.
