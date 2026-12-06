# New sign-in (feature flag)

`NEXT_PUBLIC_NEW_SIGN_IN=true` switches on the new way in. Any other value, or no
value, keeps today's screens exactly: the Tower screen for students and the
separate Educator / Parent pages. The flag is read only in `lib/new-sign-in.ts`.
Next.js bakes `NEXT_PUBLIC_*` values in at build time, so turning it on or off
in Vercel needs a redeploy.

## What changes with the flag on

| Screen | Where | Notes |
| --- | --- | --- |
| Who's here? | `/login` with no `?as=`, `?recovery=`, `?code=`, `?error=` or `?demo=1` | Student half (valley, violet) and grown-up half (white, lime). "Start a free trial" opens the parent Create Account form. |
| Explorer sign-in | Student side, or `/login?as=student`, or a class-code link | School / Home switch, class code, username, 4-digit password. Same `handleStudentLogin` and login RPCs as the Tower screen. The five-tap demo door sits on the logo. |
| Welcome back | Student side when this device remembers children | Pick a child, type the password, Go. "Someone else" opens the Explorer sign-in. Each child can be removed from the device. |
| Parent & educator sign in | Right-hand side | One card with a Parent / Educator switch. The two logins stay separate (they route differently after sign-in). Links: free trial, teacher Activate Invite, Explorer sign-in. Password reset screens are unchanged. |

`/student` QR links without a class code go to `/login?as=student` (past Who's
here); links with `?code=` still go to `/login?code=...` as before.

There is no in-app QR scanner. "Scan the QR code" explains how to use the
device camera on the login card, which opens the card's link.

## What the device remembers

`lib/remembered-explorers.ts` keeps up to six children in localStorage
(`reliq_remembered_explorers_v1`): first name, year label, username, School or
Home, and the class code for school logins. Never passwords, session tokens or
student ids. A child is added only after a successful sign-in with the flag on.
Signing in from Welcome back still needs the password, checked by the same RPCs.

## Rollback

Unset `NEXT_PUBLIC_NEW_SIGN_IN` (or set it to anything but `true`) and redeploy.
No database or migration changes are involved.
