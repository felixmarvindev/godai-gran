# POS / Supplier Persona

Generic pattern for **input suppliers** and **product distributors** across verticals.

## Positioning

**Point-of-sale system** for merchants who sell to SME operators.

| Vertical    | Supplier example                        |
| ----------- | --------------------------------------- |
| Agriculture | Agro-shop (seed, fertilizer, pesticide) |
| Services    | Beauty/product distributor to salons    |
| Retail      | Wholesaler to dukas                     |

## Core flows

1. **New sale** — select product, quantity, price
2. **Customer lookup** — by MSISDN (farmer, salon owner)
3. **Receipt** — SMS/WhatsApp confirmation to both parties
4. **Stock decrement** — simple inventory

## Embedded finance (Cedric)

Primary monetization path (stakeholder input):

- Input/product **credit at checkout**
- Supplier **working capital** based on POS volume
- Repayment from operator's operational data (harvest, daily takings)

## Channel assumption

Likely needs **web or lightweight app** for shop owner — USSD alone may be insufficient for inventory. See OQ-02 in open-questions.md.

## Open questions

- Offline sale sync?
- M-Pesa payment integration at POS?
- Credit scoring model inputs?
