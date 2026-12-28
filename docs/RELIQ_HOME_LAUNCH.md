# RELIQ Home release checklist

Production sign-up stays off until separately approved. Keep preview on its sandbox and staging database. Never copy a production secret into preview.

1. Integrate with current main, run npm run qa:home-billing, npm run qa:critical, npm run lint:qa and npm run typecheck in a complete checkout. Review the billing migrations, permissions, account deletion, trial verification and reconciliation job before any production database work. Test refunds against older subscriptions because revocation currently looks up the customer.
2. Verify HTTPS and routing for https://app.reliq.au, /parent#billing, /trial and /api/billing/webhook. Confirm the live customer portal shows RELIQ, returns to the parent dashboard and allows cancellation at period end. Confirm the public business details, support contact, trial reminders and verified sender.
3. In the production environment only, set NEXT_PUBLIC_APP_ENV=production and NEXT_PUBLIC_APP_URL=https://app.reliq.au. Check the production NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY. Store SUPABASE_SERVICE_ROLE_KEY, STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET, RESEND_API_KEY and CRON_SECRET as server secrets. Configure EMAIL_FROM. Use the live endpoint signing secret, never the preview bypass token.
4. After receiver approval, deploy with BILLING_LIVE_MODE=true and RELIQ_HOME_LAUNCH unset. Confirm /api/billing/config returns enabled false and an unsigned webhook POST returns 400. Verify the destination matches HANDLED_STRIPE_EVENTS, enable the live destination and verify signature processing and deduplication with a controlled event. Check portal and checkout links in sandbox first.
5. Only after launch approval set RELIQ_HOME_LAUNCH=true and redeploy. Verify a controlled sign-up, email verification, licence totals, card recovery, cancellation and return navigation. Monitor webhook processing and reconciliation. The launch switch gates all parent billing actions, including management. Once subscribers exist preserve management and cancellation access during any rollback.

## Nightly billing recovery

The production cron calls GET /api/billing/reconcile daily at 16:15 UTC (02:15 AEST or 03:15 AEDT the following day). Check for existing external timers before rollout. Set a random CRON_SECRET in Production before deploying. Verify the job in Vercel Cron Jobs after deployment. Authentication failures return 401 and disabled billing returns 503. Neither sends email. Keep launch disabled until separately approved.

With billing enabled, check the first scheduled invocation for HTTP 200 and zero failed updates and duplicate customers. A partial failure, duplicate current subscription or interrupted scan returns 500 and attempts a production Resend alert to sean@brightupeducation.com.au. Monitor missing runs, timeouts, rejected mail and non-200 responses separately in hosting logs. Review Stripe and the account before retrying. Do not automatically cancel duplicates.
