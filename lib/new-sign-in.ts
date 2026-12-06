/**
 * The new way in: the "Who's here?" split screen, the valley Explorer sign-in,
 * Welcome back, and the restyled grown-up sign-in (see docs/NEW_SIGN_IN.md).
 *
 * OFF unless NEXT_PUBLIC_NEW_SIGN_IN is "true". With it off, /login and
 * /student behave exactly as before (the Tower screen for students). Next.js
 * inlines NEXT_PUBLIC_* values at build time, so the server and the browser
 * always agree, and changing it needs a redeploy. This is the only place the
 * variable is read.
 */
export const NEW_SIGN_IN_ENABLED = process.env.NEXT_PUBLIC_NEW_SIGN_IN === "true";
