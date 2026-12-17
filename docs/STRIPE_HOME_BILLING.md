# RELIQ at Home: Stripe billing and school hours

Branch: `home/stripe-billing-2026-12-17` (rebuilt on main from `overnight/stripe-home-2026-12-06`).
Built in **Stripe test mode only**. Nothing is live until the migrations below are pasted and the
environment variables are set.

Seller: **BrightUp Education Pty Ltd (ABN 50 705 061 623)**, trading as RELIQ. The live Stripe account,
receipts and invoices must be in the company's name.

## What it does

- **Plans** (prices are totals, any GST included; quantity always 1)

  | Plan | Monthly | Yearly | Children | Stripe lookup keys |
  |---|---|---|---|---|
  | 1 Child | $12.50 | $129 | 1 | `reliq_home_child_monthly`, `reliq_home_child_yearly` |
  | Family | $15 | $149 | 2–5 (flat) | `reliq_home_family_monthly`, `reliq_home_family_yearly` |

  The server checks each Stripe price's amount, currency (AUD) and interval against these numbers
  and refuses checkout if they don't match.
- **One free 7-day trial per family.** The card is taken up front (`payment_method_collection: always`).
  The trial is remembered in the family record and in Stripe's history for the customer.
- **One family record** (`public.home_access_accounts`, one row per parent) feeds each child's
  existing home row in `student_access_entitlements`. Home login already checks that row. The
  `provider` column (`stripe` | `apple` | `google` | `manual`) and the provider-neutral
  `billing_apply_subscription` function are where Apple App Store Server Notifications and Google
  Play RTDN would plug in later. Those are not built.
- **Child limit is checked on the server**: 1 child or 5. Adding a second child on 1 Child shows the
  Family upgrade with the charge first (nothing during the trial; the trial keeps its end date).
  Moving down to 1 Child is booked for renewal (a Stripe subscription schedule). The parent chooses
  which child keeps access. Progress is never deleted. Children who lose access only have their home
  row marked `expired`.
- **Lifecycle**: renew = no change. Cancel = access until the end of the paid period. Failed payment =
  access stays on while Stripe retries (`past_due`), then off when Stripe gives up. Full refund or
  dispute = off now, and the subscription is cancelled in Stripe so the family isn't charged again.
  A partial refund doesn't change access. Resubscribe = back on straight away (a new subscription).
- **Webhooks** (`/api/billing/webhook`): the signature is verified on the raw body. Each event id is
  stored in `billing_provider_events` and handled only once. A failed event returns 500 so Stripe
  retries it. The subscription is always **re-read from the Stripe API**, so the event body, the order
  events arrive in and the browser are never trusted.
- **Nightly reconciliation** (`/api/billing/reconcile`, protected by `CRON_SECRET`): lists every
  Stripe subscription and applies each one that uses a RELIQ at Home price. It also reports any
  customer paying for more than one live plan (`duplicateCustomers`), for you to sort out by hand.
- **Parent UI**: a "RELIQ at Home" card on Parent Home. It offers a plan choice and **Start free
  trial**. Once a plan exists it shows the status, plan, renewal date, **Manage billing** (Stripe
  Customer Portal), Upgrade to Family, and Move to 1 Child at renewal. The card stays hidden until the
  Stripe and service-role keys are set.
- **Linking a child** (Explorer Code + 4-digit password) covers them under the family's plan if it
  has room; it no longer switches on free access. The same goes for **Move a class to home** in
  Admin: a moved child gets Home access only from a linked family's plan.
- **Deleting a parent account** (Your account → Delete) goes through `/api/parent/delete-account`,
  which cancels every live Stripe subscription the parent has, straight away, before deleting.
  The database refuses to delete a family whose plan is still running, and a late webhook for a
  deleted parent is ignored.
- **School hours** (behind a flag, **OFF**): see the last section.

## 1. Environment variables (Vercel → Settings → Environment Variables, mark each **Sensitive**)

| Name | Value | Notes |
|---|---|---|
| `STRIPE_SECRET_KEY` | `sk_test_…` from the Stripe sandbox (a restricted key is fine, see below) | Live keys (`sk_live_`/`rk_live_`) are refused unless `BILLING_LIVE_MODE=true` |
| `STRIPE_WEBHOOK_SECRET` | `whsec_…` from the webhook endpoint (step 2) | |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase → Project Settings → API → service_role / secret key | Server only. Used only by `lib/billing/store-supabase.ts` to call the `billing_*` functions |
| `CRON_SECRET` | a long random string | Vercel Cron sends it as `Authorization: Bearer …` |
| `BILLING_LIVE_MODE` | leave unset | Set to `true` only when you go live with live keys |

A restricted key needs write access to Customers, Checkout Sessions, Subscriptions, Subscription
Schedules, Customer Portal and Invoices, and read access to Prices and Charges.

Never put any of these in `NEXT_PUBLIC_*` variables.

## 2. Stripe sandbox setup

0. **Business details** (Settings → Business): legal entity BrightUp Education Pty Ltd, ABN
   50 705 061 623; public business name and statement descriptor `RELIQ`. Only verify the **live**
   account once the company bank account is ready. Tax: handle manually; add a 10% GST-inclusive
   rate only after the accountant confirms GST registration and its start date.

1. **Webhook endpoint**: Developers → Webhooks → Add endpoint
   - URL: `https://<app domain>/api/billing/webhook` (the app's own domain, the one parents use)
   - Events: `checkout.session.completed`, `customer.subscription.created`,
     `customer.subscription.updated`, `customer.subscription.deleted`, `customer.subscription.paused`,
     `customer.subscription.resumed`, `invoice.paid`, `invoice.payment_failed`, `charge.refunded`,
     `charge.dispute.created`
   - Copy the signing secret into `STRIPE_WEBHOOK_SECRET`.
2. **Customer Portal** (Settings → Billing → Customer portal):
   - Allow: update payment method, view invoices/billing history, cancel subscription.
   - Cancellation: **at end of billing period** (not immediately).
   - **Turn OFF "switch plan" / plan changes and quantity changes.** Upgrades and downgrades go
     through RELIQ so the child limit and the "who keeps access" choice are enforced.
   - Default return URL: `https://<app domain>/parent`.
3. **Failed payments** (Settings → Billing → Subscriptions and emails → Manage failed payments):
   Smart Retries over about 1–2 weeks, then **cancel the subscription** (or mark it unpaid). Either ends access.
4. **Prices**: the four lookup keys already exist in the sandbox. Check the amounts are $12.50, $129,
   $15 and $149 AUD, tax-inclusive.
5. **Cron** (optional, after the env vars are set): add this to `vercel.json`. It isn't added on the
   branch, so nothing runs before you choose:
   ```json
   { "crons": [{ "path": "/api/billing/reconcile", "schedule": "30 15 * * *" }] }
   ```
   (15:30 UTC is 2:30am Melbourne summer time.)

## 3. Migrations (paste into the Supabase SQL Editor, in this order)

1. `supabase/migrations/20261217120000_home_billing.sql`
2. `supabase/migrations/20261217130000_school_hours_home_access.sql`

**When to run them:** run #1 only when you're ready to charge. From that moment, new home children
and "Switch on Home access" need a paid plan or trial. Existing free home access is left exactly as
it is. Run #2 any time; it changes nothing until the flag is switched on.

Both run in a transaction and are safe to run twice.

### #1 impact
- **Schema:** new tables `home_access_accounts` and `billing_provider_events`; new column
  `student_access_entitlements.home_access_account_id`.
- **Functions:**
  - New service-role functions: `billing_claim_event`, `billing_finish_event`, `billing_get_account`,
    `billing_set_customer`, `billing_find_parent`, `billing_apply_subscription`,
    `billing_revoke_subscription`.
  - New parent functions: `get_my_home_billing`, `parent_refresh_home_access`,
    `parent_choose_home_access_child`.
  - New internal helpers: `home_plan_child_limit`, `home_access_account_grants`,
    `home_access_covered_students`, `home_access_recompute_student`, `home_access_sync_account`.
  - Replaced: `create_home_student_for_parent` (no free access; child limit),
    `activate_free_home_access` (same name, now plan-backed or refuses with hint `home_plan_required`),
    `confirm_parent_child_link` and `platform_owner_move_class_to_home` (Home access from the family's
    plan), and `delete_my_parent_account` (refuses with hint `home_plan_active` while a plan runs;
    removes the plan record).
  - Dropped: `grant_free_home_access` (free access on link or class move, from `20261217100000`).
- **Grants/RLS:**
  - Both tables have RLS on, no policies and no client privileges.
  - The `billing_*` functions are EXECUTE for `service_role` only.
  - The parent functions are EXECUTE for `authenticated`, and each checks the parent role.
  - The helpers have no client EXECUTE.
- **Data:** none changed. Every existing free or complimentary home row stays active.
- **Rollback:** the SQL is in the migration header. In short:
  1. Re-run the old `create_home_student_for_parent` (from `20261201130000`).
  2. Re-run the old `activate_free_home_access` (from `20260812100000`).
  3. Re-run `delete_my_parent_account` (from `20261216140000`) and all of `20261217100000`.
  4. Drop the new functions.
  5. Optionally drop the column and the two tables (this loses billing history).

### #2 impact
- **Schema:** new tables `platform_feature_flags` (one row, `school_hours_home_access = false`) and
  `school_term_dates`; new column `schools.time_zone` (default `Australia/Melbourne`, checked by a trigger).
- **Functions:**
  - New: `student_session_for`, `student_learning_window`, `student_session_window_allows`,
    `platform_flag_enabled`, `get_student_learning_window_secure` (anon + authenticated).
  - Replaced: `can_access_student_read` and `can_write_student` (same logic plus the window check),
    and `student_login_lookup` (window check after a correct code).
- **Grants/RLS:** the new tables have RLS on and no client privileges. Existing grants are kept.
- **Data:** none.
- **Rollback:**
  - First step: switch the flag off.
  - Full rollback (SQL in the header):
    1. Re-run the old `can_access_student_read` and `can_write_student` (from `20260812120000`).
    2. Re-run the old `student_login_lookup` (from `20261126110000`).
    3. Drop the new functions and the trigger.

### Existing free home accounts (needs your sign-off, nothing is changed)

This read-only query lists them:

```sql
select e.student_id, s.display_name, e.billing_status, e.starts_at,
       (select string_agg(l.parent_user_id::text, ', ') from parent_student_links l
         where l.student_id = e.student_id and l.status = 'active') as parents
from student_access_entitlements e join students s on s.id = e.student_id
where e.access_source = 'home' and e.status = 'active'
  and e.billing_status in ('free', 'complimentary') and e.home_access_account_id is null
order by e.starts_at;
```

To give a family free access on purpose later, insert a `manual` plan with `billing_apply_subscription`
(service role) using provider `'manual'`. That gives `complimentary` home rows.

## 4. Testing in the sandbox (after steps 1–3, on a preview deployment)

1. Sign in as a test parent and add a child. The child has no home access yet.
2. Parent Home → RELIQ at Home → 1 Child → Start free trial → card `4242 4242 4242 4242`.
   You should return to `/parent?billing=started` and see "Free trial until …". The child can sign in.
3. Add a second child. The Family upgrade appears with "Nothing to pay today". Confirm it, and the
   child is created with access.
4. Manage billing → cancel. The card shows "Free trial ends …"/"Cancelled. Access until …".
5. To test failed payments use card `4000 0000 0000 0341`. Use test clocks to fast-forward renewals.
6. Refund the charge in the Dashboard. Access goes off and the subscription is cancelled.
7. `curl -H "Authorization: Bearer $CRON_SECRET" https://<preview>/api/billing/reconcile`

## 5. School hours (flag OFF by default)

**Rule.** When the flag is on, a student who signs in through a school class may learn
Monday–Friday, 8:00am–4:00pm in **the school's own time zone** (`schools.time_zone`), on school days.
Outside that (evenings, weekends, holidays) they need active home access.

**Lesson in progress.** A session used in the 15 minutes before 4pm keeps working until 4:45pm, so a
lesson in progress can be finished. The app also waits until the child leaves a lesson, quiz or test
screen before showing "School's out!".

**Holidays.** A school with rows in `school_term_dates` for the year only has school days inside its
terms. A school with no rows treats every weekday as a school day. There's no UI for term dates yet;
enter them by SQL.

**Where it's enforced.** On the server, on every student-session read and write
(`can_access_student_read` / `can_write_student`), and at school sign-in. It is not just a login check.
Students with no school, teachers, parents and admins are not affected.

**What the child sees.** "School's out! Ask a grown-up about RELIQ at home." There's no price. OK
signs them out.

**Set time zones before enabling** (anything that isn't Melbourne):

```sql
update schools set time_zone = 'Australia/Perth' where id = '…';
```

**Enable after giving schools notice:**

```sql
update platform_feature_flags set enabled = true, updated_at = now() where key = 'school_hours_home_access';
```

**Disable:** the same statement with `false`.

**Known limits:**
- The grace window is based on session activity, not on which lesson was open.
- A child with a legacy free home row counts as having home access.
- Students already signed in are checked on their next request, not only at sign-in.

## Tests

- `npm run qa:home-billing`: webhook handling with a stand-in Stripe and database (signature failure,
  tampering, duplicates, retries, every lifecycle event, refund/dispute, wrong-family customer,
  reconciliation), plans and prices, live-key guard, parent summary text, School's out screen rules.
- `npm run qa:home-billing-db`: a disposable Postgres in Docker running both migrations twice. It
  covers:
  - trial, limits, upgrade and downgrade, every lifecycle state, superseded and revoked
    subscriptions, legacy grants, children with two parents, event idempotency;
  - school hours across Melbourne and Perth, weekends, holidays and grace;
  - in-session and sign-in refusal under the real `anon` role with and without a session;
  - the flag;
  - permissions.
