# RELIQ native app (iPad and iPhone)

A [Capacitor](https://capacitorjs.com) shell that opens the live RELIQ app at
`https://app.reliq.au` inside a native iOS app. All learning, logins and saving
still happen in the web app, so there is one codebase and one set of rules.
Android follows about a month after iOS (`@capacitor/android`, `cap add android`).

This folder has its own `package.json` and lockfile so the website build on
Vercel never installs or compiles it. The repo's typecheck and lint skip it.

## What's here

| Path | What it is |
|---|---|
| `capacitor.config.json` | App id `au.reliq.app`, name, live URL, splash screen |
| `www/offline.html` | Shown when the app can't reach RELIQ (no internet) |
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

To try the app against another address (a preview deploy, or the current
domain before `app.reliq.au` is live), change `server.url` in
`capacitor.config.json`, run `npm run sync`, and don't commit the change.

## Still to do

- App icon and splash: waiting on Sean's pick. Then put a 1024 px `assets/icon.png`
  here and run `npm run icons`.
- `app.reliq.au` must be live before the app is useful outside testing.
- Streak notifications (`@capacitor/push-notifications`) need an APNs key from
  the company Apple developer account.
- In-app purchase and the shared home-access switch: see
  `docs/NATIVE_APP_PLAN.md`.
