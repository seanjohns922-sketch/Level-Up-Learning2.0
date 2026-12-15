# Production parity

Local testing can't see how production is set up. On 15 Dec 2026, friends worked locally but every
friend showed offline in production for two reasons. Production only allows private Realtime channels,
and a realtime policy named a function that students (`anon`) may not run. Students sign in with a RELIQ
session token, not Supabase Auth, so to the database they are always `anon`.

## Before every release

1. `npm run qa:critical` includes `qa:production-parity-static`, which checks that every Realtime channel
   is private and allowed by the realtime policy.
2. `npm run qa:production-parity` is read-only against production. It checks that every database function
   and table the app uses exists, and that a student can really join `online:`, `world:` and `battle:` and
   see presence and messages. It also checks that `screen-*` stays refused.
3. After pasting any migration, run `npm run qa:production-parity-sql`, then paste
   `supabase/manual/production-parity/check.sql` into the SQL Editor. No rows means all clear. It finds:
   - migrations not pasted, or pasted only in part
   - policies that name a function a role can't run
   - app functions no browser role may call
   - app tables with row security off

## New feature rules

- A new Realtime channel needs all three of these:
  - `private: true`
  - an entry in `STUDENT_CHANNELS`/`TEACHER_CHANNELS` (`scripts/production-parity-check.mjs`)
  - its topic in the realtime policy
- Anything a student calls must be executable by `anon` and guarded by `assert_student_write` or a similar check.
- Test anything that touches roles, policies or Realtime as `anon` in production with
  `qa:production-parity` before telling a school it works.

## Settings that live only in dashboards (check by hand, no script can read them)

| Where | Setting | Expected |
|---|---|---|
| Supabase → Realtime → Settings | Allow public access to channels | **Off** (private only) |
| Supabase → Auth → Sign In / Providers | Confirm email | Off today (`mailer_autoconfirm: true`). If switched on, parents need working SMTP and a redirect back to `/login` |
| Supabase → Auth → SMTP | Custom SMTP (Resend) | **Required** for password-reset emails to reach real parents; the built-in mailer only sends to project team members |
| Supabase → Auth → URL Configuration | Site URL | `https://reliq.au` (or the app domain) |
| Supabase → Auth → URL Configuration | Redirect URLs | Every app origin + `/login`, otherwise password reset skips the new-password step |
| Supabase → Auth → Email Templates | Confirm / reset templates | Pasted from `supabase/templates/` |
| Supabase → Database → Extensions | pg_cron | Enabled (school-year rollover, signup purge) |
| Vercel → Production env | `NEXT_PUBLIC_ADMIN_MODE` | **Not set** (it skips all progression gates) |
| Vercel → Production env | `NEXT_PUBLIC_LEVEL7_LIVE`, `NEXT_PUBLIC_LEVEL8_LIVE` | `true` when those levels are live for home learners |
| Vercel → Production env | `ELEVENLABS_API_KEY`, `ELEVENLABS_VOICE_ID` | Set (read-aloud falls back to the device voice without them) |
| Vercel → Production env | `RESEND_API_KEY`, `EMAIL_FROM`, `EMAIL_REPLY_TO`, `NEXT_PUBLIC_APP_URL` | Set (school admin invites) |
