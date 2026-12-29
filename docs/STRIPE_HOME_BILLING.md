# RELIQ Home billing preview

This branch is for synthetic families in Stripe sandbox and level-up-staging only. Production billing is disabled. Keep public sign-up closed until integration testing and a separate launch review.

## Plans

One child costs A$12.50/month or A$129/year. Family covers two to five children. Each extra child adds A$2.50/month or A$25/year. Stripe quantity is the total number of licences. The four test IDs are in lib/billing/stripe-prices.ts. Checkout checks the graduated tiers and rejects volume pricing.

Eligible parents get a seven-day trial with a card. Adding a licence requires confirmation of a fresh quote. An upgrade during a trial preserves its end date. A paid upgrade invoices the prorated difference. Reductions take effect at renewal and parents choose who stays covered. Removing a profile alone does not reduce the bill. An overdue renewal allows up to seven days from the start of the unpaid period. Cancellation or revocation can end access sooner.

## 1. App preview only

Scope variables to home/stripe-billing-2026-12-17 in the app project. Keep secret values out of Git, screenshots and logs.

- NEXT_PUBLIC_APP_ENV set to staging
- NEXT_PUBLIC_SUPABASE_URL set to https://xlysruwxbpabaqozcgiu.supabase.co
- NEXT_PUBLIC_SUPABASE_ANON_KEY from that staging project
- SUPABASE_SERVICE_ROLE_KEY from staging (secret)
- STRIPE_SECRET_KEY from the matching Stripe sandbox (secret)
- STRIPE_WEBHOOK_SECRET for this preview endpoint (secret)
- NEXT_PUBLIC_APP_URL set to the stable HTTPS branch preview origin

Redeploy the branch after configuration. Check that Stripe can POST to the signed endpoint through preview protection without exposing the rest of the app.

## 2. Stripe sandbox

1. **Webhook endpoint**: Developers → Webhooks → Add endpoint
   - URL: `https://<stable preview domain>/api/billing/webhook` (the app's own domain, the one parents use)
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
   - Default return URL: `https://<stable preview domain>/parent`.

Set sandbox retries within a week. Check the invoice totals for two children (A$15 or A$154) and five (A$22.50 or A$229).

## 3. Staging migrations

Review and apply in order on staging only, after the earlier migrations on this branch. Back up first.

1. 20261217120000_home_billing.sql
2. 20261217130000_school_hours_home_access.sql
3. 20261223010000_home_licences.sql

The third migration adds licence_count, scheduled_quantity and preferred_children, restricts billing updates to the service role, and changes the access and parent functions. Existing Family accounts retain their previous limit until synced. For rollback restore the staging snapshot, or export the new fields, remove the new RPC signatures and restore the previous functions before removing those fields.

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

## 4. Preview verification

Use synthetic accounts. Verify the trial, first payment, failed retries, duplicate webhook delivery, cancellation, resubscription without a second trial, and plan changes during and after the trial. Confirm that reducing five to three preserves progress and school access. Confirm rejected payment leaves the original quantity unchanged. Check that the test database and Stripe agree after each webhook.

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
