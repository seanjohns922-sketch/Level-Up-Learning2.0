# New sign-in (feature flag)

The new way in is ON (Sean, 6 Dec 2026). `NEXT_PUBLIC_NEW_SIGN_IN=false` is the
kill switch: it brings back the old screens exactly (the Tower screen for students
and the separate Educator / Parent pages). The flag is read only in `lib/new-sign-in.ts`.
Next.js bakes `NEXT_PUBLIC_*` values in at build time, so turning it on or off
in Vercel needs a redeploy.

## What changes with the flag on

| Screen | Where | Notes |
| --- | --- | --- |
| Who's here? | Native iPad app only, `/login` with no `?as=`, `?recovery=`, `?code=`, `?error=` or `?demo=1` | Student half (valley, violet) and grown-up half (white, lime). "Start a free trial" opens the parent Create Account form. |
| Explorer sign-in | Student side, or `/login?as=student`, or a class-code link | School / Home switch, class code, username, 4-digit password. Same `handleStudentLogin` and login RPCs as the Tower screen. The five-tap demo door sits on the logo. |
| Welcome back | Student side when this device remembers children | Pick a child, type the password, Go. "Someone else" opens the Explorer sign-in. Each child can be removed from the device. |
| Parent & educator sign in | Right-hand side | One card with one switch: Parent / Educator. The two logins stay separate (they route differently after sign-in). Under the Sign in button: parents get "New family? Start a free trial" (Create Account), educators get "Teachers: your school sends your invite. Activate it here" (Activate Invite); each step links back to signing in, and the heading names the step. "Student? Explorer sign-in" sits under the card. `?as=parent`, `?as=educator`, invite (`&invite=1`) and reset links open the same steps as before; password reset screens are unchanged. With the flag off, the old Log In / Create Account and Log In / Activate Invite switches come back. |

### Student side on load

In browsers, including iPad Safari, plain `/login` opens the student flow.
Back from the top of that flow returns to [RELIQ](https://reliq.au). In the
iPad app it returns to the chooser. With remembered children, Back from
Explorer sign-in still goes to Welcome back first.

Which children a device remembers is only known in the browser. Until it has
been read (the server render and the first browser render), the student side
shows the valley with the Back button and nothing else, then Welcome back or the
Explorer sign-in. So the Explorer sign-in never flashes up before Welcome back,
and the server and browser HTML match (no hydration warning).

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

Set `NEXT_PUBLIC_NEW_SIGN_IN=false` in Vercel and redeploy.
No database or migration changes are involved.
