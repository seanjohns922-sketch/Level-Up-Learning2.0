# PA6 Home Subscription Decisions

Status: approved commercial direction, deferred implementation.

This document records decisions for PA6. It does not authorise implementation in PA4 or PA5. No checkout, payment provider, webhook, paid entitlement, invoice, subscription, trial conversion or billing UI is currently active.

## Pricing

Australian web pricing from 21 December 2026. One household buys an exact number of child licences, up to five. The first child costs $12.50 monthly or $129 annually. Each extra child adds $2.50 monthly or $25 annually.

| Children | Monthly | Annual | Annual saving |
| ---: | ---: | ---: | ---: |
| 1 | $12.50 | $129 | $21 |
| 2 | $15 | $154 | $26 |
| 3 | $17.50 | $179 | $31 |
| 4 | $20 | $204 | $36 |
| 5 | $22.50 | $229 | $41 |

Before launch, the Platform Owner must confirm whether displayed Australian prices are GST-inclusive. Prices must be configured in the payment provider as integer cents and referenced by immutable provider price IDs. Application clients must never supply or calculate an authoritative charge amount.

## Subscription Ownership

- One subscription belongs to one parent household account, not to a child, email address or school.
- A household subscription grants Home entitlements to specifically linked canonical students up to the plan allowance.
- The trial and paid periods both grant the selected number of licences. Check assignments atomically on the server. A two-child purchase grants two places even if the household has more linked children.
- School access remains independent from parent billing.
- Multiple parent relationships must not create duplicate child identities or duplicate paid entitlements.

## Billing Intervals

Proposed Stripe setup for new purchases uses one recurring graduated price per interval. Quantity equals the total number of children.

| Interval | First unit (cents) | Each subsequent unit (cents) |
| --- | ---: | ---: |
| Monthly | 1250 | 250 |
| Annual | 12900 | 2500 |

Use per-unit rates with zero flat fees. Validate an integer quantity of 1 through 5 server-side before checkout or changes. Confirm price IDs, interval and quantity against the provider before granting access. Reject unsupported combinations. Keep legacy subscriptions separate and preserve their terms until explicitly migrated.

Map verified Apple product IDs to the same licence counts. Confirm Apple prices separately before enabling purchases. Check for an existing subscription across providers before starting a new one.

## Lifecycle Rules

- Successful payment activates or renews derived Home entitlements.
- Failed payment enters an explicit grace period before Home entitlement ends.
- Cancellation retains access until the paid-through date.
- Expiry or cancellation never deletes student identity, learning, assessments, Gems, Cards, Realmies or school history.
- Resubscription reuses the same parent and student identities.
- Monthly-to-annual upgrades may take effect immediately with provider-calculated credit.
- Annual-to-monthly changes take effect at annual renewal.
- Plan upgrades may take effect immediately with provider-calculated proration.
- Plan downgrades take effect at renewal.
- A downgrade below the number of linked children requires the parent to choose which children retain paid Home access before the downgrade completes.
- Refunds follow an explicit Platform Owner policy and are not inferred automatically from unused time.
- Annual renewals receive an advance renewal reminder.

## Integrity Requirements

- Billing webhooks are signature-verified, server-only and idempotent.
- Every provider event is recorded once in an immutable webhook event log.
- Subscription, invoice, payment, refund, cancellation and entitlement history remain reconcilable.
- Entitlement is derived from canonical subscription state; client claims and plan display names are never authoritative.
- Replayed, delayed or out-of-order events must not duplicate access or regress a newer subscription state.
- Parent billing cannot grant parent write access to child progression or rewards.
- School and Home entitlements form a union. Ending one source does not cancel another valid source.

## Platform Admin Requirements

PA6 reporting must expose active, trial, grace, past-due, cancelled and expired subscriptions; renewal dates; household child allowance and assigned children; MRR and ARR; failed payments; refunds; and provider reconciliation exceptions.

## Deferred Scope

Do not implement these decisions before PA6. PA5 may enforce school-hours and Home entitlement boundaries, but it must continue treating Home access as an entitlement independent of payment-provider state.
