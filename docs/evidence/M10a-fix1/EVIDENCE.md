# M10a-fix1 evidence: Payment correction QRIS cancel guard & consistent lock order

Date: 2026-12-10.

## Checklist

| Criterion (req ID) | Status | Command | Excerpt (≤20 lines) |
| --- | --- | --- | --- |
| OWN-4, PAY-4 (`correctPayment` cancels `pending` QRIS with reference at provider before marking `paid`; refuses 409 if keys missing or cancel fails; `applyQrisStatus` logs warn if already `paid` under non-QRIS method) | PASS | `node scripts/evidence_run.ts M10a-fix1 fix1-tests -- sh -c 'node ace test --files="owner_payment_reconciliation.spec.ts,owner_reconciliation.spec.ts,payments.spec.ts"'` | see below |
| Lock order (`Order` locked before `Payment` in `correctPayment`, `advancePaidOrder`, `resolveAmountMismatch`, `applyQrisStatus`) | PASS | `node scripts/evidence_run.ts M10a-fix1 fix1-tests -- sh -c 'node ace test --files="owner_payment_reconciliation.spec.ts,owner_reconciliation.spec.ts,payments.spec.ts"'` | see below |

Excerpt (`tmp/evidence/M10a-fix1/logs/fix1-tests.log`):

```text
  ✔ PAY-2: webhook verifies X-Belibayar-Signature, confirms via inquiry, and is idempotent (92.78ms)
  ✔ STAFF-14, PAY-4: staff records cash payment, cancels live QRIS, and receipt shows payment (96.29ms)
  ✔ CUST-11: customer receipt is only available for completed orders (60.18ms)

functional / Walk-in counter payments (STAFF-14, GUEST-8, GUEST-9, PAY-4, PAY-5, MSG-1.1) (tests/functional/walk_in_payments.spec.ts)
  ✔ authorizes only staff/owner on GET /staf/transaksi/:id/bayar and redirects online orders (STAFF-14) (74.73ms)
  ✔ hides disabled payment methods and marks unconfigured QRIS unavailable (PAY-5) (32.55ms)
  ✔ refuses short cash and accepts full cash, cancelling live QRIS and sending MSG-1.1 once (STAFF-14, PAY-4, GUEST-9) (56.18ms)
  ✔ QRIS charge for walk-in and webhook payment sends MSG-1.1 once; duplicate webhook sends nothing (PAY-1, GUEST-9) (52.62ms)
  ✔ sends no MSG-1.1 when WHATSAPP_ENABLED=false and sends no walk-in message for online orders (D123, GUEST-9) (59.05ms)
❯ Reverted 19 migrations (94 ms)

 PASSED 

Tests  14 passed (14)
```

## Run & view

- No UI changes in `M10a-fix1` (backend guard, logging, and lock ordering).

## Screens

- No new or changed pages in `M10a-fix1`.

## How it works

- `PaymentService.correctPayment`: when `markAsPaid` is set on a `pending` QRIS payment with a `reference`, checks `isQrisConfigured()` and calls `cancelCharge(reference, reason)` before opening the transaction; if unconfigured or cancel fails, throws `409` `"QRIS masih aktif di penyedia pembayaran. Coba lagi atau cek ulang di Rekonsiliasi."` without mutating any data.
- `PaymentService.{correctPayment,advancePaidOrder,resolveAmountMismatch,applyQrisStatus}`: always locks `orders` first, then `payments`, matching `OrderService.cancelOrderByOwner`.
- `PaymentService.applyQrisStatus`: keeps already-`paid` payments idempotent and emits `logger.warn({ paymentId, reference })` if Belibayar reports `paid` for a payment whose method was corrected away from `qris`.

## Code tour

- `app/services/payment_service.ts`: provider cancel guard in `correctPayment`, `logger.warn` in `applyQrisStatus`, and consistent `Order` → `Payment` lock order.
- `tests/unit/owner_payment_reconciliation.spec.ts`: unit test covering missing keys, failed cancel (409, no DB changes), successful cancel → `paid`, and idempotent late `paid` webhook.
- `docs/ARCHITECTURE.md`: recorded `D129`.

## Decisions & deviations

- `D129`: `correctPayment` cancels `pending` QRIS at Belibayar before marking `paid` (409 otherwise); `applyQrisStatus` stays idempotent with a `logger.warn` on method-corrected `paid` payments because `PAY-7` has no `(new) → refund_due` transition and a `pending` QRIS cannot be corrected to `paid` while still live at the provider.
