# RELIQ native app plan

Agreed with Sean on 6 December 2026. The app sits alongside the website and
doesn't replace it. The shell lives in `native/` (see `native/README.md`). It
opens the live app at app.level-uplearning.com.au until the domain move to
app.reliq.au, which must come before the store release.

## Order

1. January: Stripe on reliq.au for home families.
2. Apple app, **iPad only** (Sean, 6 Dec: kids shouldn't use RELIQ on phones; parents use the website on iPhones), with in-app purchase and "Already paid? Sign in".
3. Android about a month later. Until then, Android families use the website.

Nothing is submitted until the Pty Ltd exists, then its D-U-N-S number, then the
Apple ($99/yr) and Google ($25) developer accounts **in the company's name**.

## Decisions

| Topic | Decision |
|---|---|
| Category | **Education**, not Kids. No parental gate is required. |
| Grown-ups in the app | The small "Parent or educator" button on the kids' screen goes straight to the grown-up sign-in. New families tap "Start a free trial". No maths question. |
| Kids at home | Always username and password, the same as at school. |
| Web prices | First child $12.50 monthly or $129 annually. Add $2.50 monthly or $25 annually per additional child in the same household, up to five total. Seven-day trial. |
| App prices | Draft single-child prices $14.99 monthly or $149.99 annually. Prices for two through five licences await approval. |
| Yearly in the app | Yes, monthly and yearly. |
| Sign-in options | Apple, Google and email. Apple requires Sign in with Apple whenever Google is offered. |
| School hours | Mon–Fri 8am–4pm in the school's time zone. Home use outside those hours needs a paid parent account. Enforced on the server, in the app as on the web. |

## One home-access switch

Stripe, Apple and Google all feed the same server-side home-access record.
`student_access_entitlements` already has `billing_status`, `billing_provider`
and `subscription_reference`. Access is read from the server, never from the
device, so a family that paid on reliq.au just signs in on the iPad, and one that
paid in the app can use the website.

Apple in-app purchase:

- StoreKit 2 subscriptions in one subscription group: one through five child licences, each monthly and yearly. Each verified product maps to an exact licence count.
  Moving between them is an upgrade or downgrade inside the group.
- On purchase, pass the parent account's id as `appAccountToken`, so Apple's
  notifications can be matched to the right family.
- App Store Server Notifications V2 go to a verified server endpoint that
  updates the home-access record (renewals, refunds, cancellations, billing retry).
- "Restore purchases" is required by Apple. It sits next to "Already paid? Sign in".
- Families manage or cancel Apple subscriptions in their Apple ID settings, not
  in the RELIQ parent dashboard. The dashboard says which way they're billed.
- A family billed by Apple shouldn't also start a Stripe subscription, and the
  reverse. The server checks the existing provider first.

## App Store listing

The full draft (name, subtitle, keywords, description, subscriptions, privacy, age rating, review notes, screenshots) is in `docs/APP_STORE_LISTING.md`.

- Category: Education. Age rating: 4+.
- Don't use "for kids" or "for children" anywhere in the listing. Apple keeps
  those for its Kids section. "Students", "learners", "explorers", "Prep to Year 8"
  and "primary school maths" are all fine.
- The app is mainly used by children, so it must have no third-party ads, no
  third-party analytics and no tracking. Today the app has none:
  `@vercel/analytics` and `@vercel/speed-insights` are installed but not used
  anywhere. Keep it that way, or check before adding them.
- App Review needs working demo logins: one parent and one student. They also
  need a way past the school-hours rule outside 8am–4pm.

## App privacy answers (draft, check before submitting)

Data is linked to the user and **not** used for tracking.

| Apple data type | What RELIQ keeps | Why |
|---|---|---|
| Contact info: name, email | Parent and educator accounts | App functionality |
| Identifiers: user id | Account and student ids | App functionality |
| Purchases | Subscription status | App functionality |
| User content: other | Children's first names, answers, progress | App functionality |
| Usage data: product interaction | Lessons, quizzes, XP, streaks | App functionality |

Recheck this table against the live database and the voice and AI-marking
features before submitting.

## App Review risk

Apple can reject apps that are "just a website" (guideline 4.2). In RELIQ's
favour: it's a full 3D learning game, it has in-app purchase, there's a native
offline screen, and streak notifications are coming. Add the notifications
before the first submission.

## Still to do (no company needed)

- Run the shell on the iPad simulator and on Sean's iPad. Needs Xcode installed.
- Test on an old 2018–20 school iPad. iOS 16 is the minimum.
- App icon: option D, black castle Q on lime. Splash: all-black RELIQ logo on white.
- Store screenshots of the current models only.
- Streak notification design. Sending them needs the company's APNs key.
