# RELIQ native app (iPad and iPhone)

A [Capacitor](https://capacitorjs.com) shell that opens the live RELIQ app
inside a native iOS app. Today that's `https://app.level-uplearning.com.au`;
it moves to `https://app.reliq.au` with the domain move. All learning, logins and saving
still happen in the web app, so there is one codebase and one set of rules.
Android follows about a month after iOS (`@capacitor/android`, `cap add android`).

This folder has its own `package.json` and lockfile so the website build on
Vercel never installs or compiles it. The repo's typecheck and lint skip it.

## What's here

| Path | What it is |
|---|---|
| `capacitor.config.json` | App id `au.reliq.app`, name, live app address (`server.url`), splash screen |
| `www/offline.html` | Shown when the app can't reach RELIQ (no internet) |
| `ios/App/App/AppIcon.icon` | The app icon, layered for iPadOS glass (Icon Composer format): lime fill plus a solid black castle Q layer. Open it in Xcode's Icon Composer to edit. |
| `assets/` | App icon (option D: black castle Q on lime) and splash (all-black RELIQ logo on white) sources, picked by Sean 6 Dec 2026;; run `npm run icons` after changing the splash (the icon itself now lives in `AppIcon.icon`; delete the `AppIcon.appiconset` that script recreates) |
| `ios/` | The Xcode project (Swift Package Manager, no CocoaPods) |

## Run it on a Mac

Needs Xcode from the Mac App Store. A free Apple ID is enough for the iPad
simulator and Sean's own iPad; the company developer account is only needed to
publish.

```sh
cd native
npm ci
npm run sync   # copies config and www into the iOS project
npm run open   # opens Xcode: pick an iPad simulator and press Run
```

To try the app against another address, such as a preview deploy, change
`server.url` in `capacitor.config.json`, run `npm run sync`, and don't commit
the change.

**Domain move:** when the app moves to `app.reliq.au`, change `server.url` in
`capacitor.config.json` and the "Try again" link in `www/offline.html`, then
run `npm run sync`.

## Still to do

- Switch to `app.reliq.au` with the domain move (see above). That must happen
  before the store release, so the app never ships with the old name.
- Streak notifications (`@capacitor/push-notifications`) need an APNs key from
  the company Apple developer account.
- In-app purchase and the shared home-access switch: see
  `docs/NATIVE_APP_PLAN.md`.
