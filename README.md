# FitTrack Pro

Offline-first workout tracker built as a web app (vanilla JS, Tailwind, Chart.js) and packaged for Android with Capacitor.

## Features

- Multiple training plans (variants), each with its own exercises and order
- Exercise catalogue with about 900 exercises in German: search, filter by muscle group and equipment, an animated drawing for each exercise (works offline), short and detailed instructions, and links to videos; you can still add your own
- Exercises can be renamed without losing history and assigned to muscle groups
- Set logging with weight and reps, weight steps per exercise (even steps with start and end, or your own list), any other weight can be typed in
- Profile with name, body weight and unit (kg or lb; data is always stored in kg)
- One set at a time, filled in from the last workout, with a choice of three inputs: large buttons, number pad or swipe wheel
- Five colour themes, or automatic light and dark
- Rest timer with presets, starts after every set; a bar shows the time left and lets you pause, restart or stop
- Configurable progress charts (max weight, estimated 1RM, volume, reps and more)
- Training frequency as a weekly grid with summary stats
- Charts and widgets can be reordered with a long press
- JSON backup (export/import) and TXT export

## Privacy

All data is stored locally on the device. There are no accounts and no trackers, and the app itself sends no requests. Only when you tap a video link does your phone open YouTube, either a fixed video or a search for that exercise.
Android's cloud backup is turned off, so your data does not end up in your Google account. Use the backup to keep a copy.
The built-in sample data (three days: today, 3 and 7 days ago) is invented.

## Building the APK

The build runs through GitHub Actions (`.github/workflows/build-apk.yml`):

1. Push changes to `main` or start the workflow manually under **Actions**.
2. After about 5–8 minutes, download the `FitTrack-Pro-APK` artifact.
3. Install the APK on your device.

To install it, you need to allow "Install unknown apps" for the app you open the file with.

### Signing key

Updates only install over an existing version if both are signed with the same key. Create one key, once:

    keytool -genkeypair -storetype PKCS12 -keystore release.keystore -alias fittrack -keyalg RSA -keysize 4096 -validity 10000
    base64 -w0 release.keystore      # macOS: base64 -i release.keystore

Add two secrets under **Settings → Secrets and variables → Actions**: `KEYSTORE_BASE64` (the base64 output) and `KEYSTORE_PASSWORD`.
Keep the keystore and password in a safe place and never commit them. Without the secrets the build falls back to a debug APK with a changing key.

The APK is only built if the tests pass. The key is only available to a separate signing job that runs no npm or Gradle code. Package versions are fixed in `package-lock.json`; commit it whenever you change dependencies.

With the signing key in place, the build also produces the `FitTrack-Pro-AAB` artifact, the app bundle for Google Play.

The version code is the workflow run number. The version name takes its first two parts from `package.json` and the run number as the third, for example `1.1.47`.

## Backup

Before an update, export your data under **Verlauf → Backup speichern** and restore it afterwards with **Backup laden**. Uninstalling the app deletes the local data.

## Tests

Automated tests run in Node with jsdom (a simulated browser) and measure coverage with Istanbul.

    npm ci
    npm test        # tests only
    npm run cov     # tests + coverage report

The `Tests` workflow runs on every pull request and before every build on `main`. It fails if coverage drops below 95 %.
The tests use their own invented fixture data. Most of them check the app logic only.

`browser.test.js` opens the app in a real Chrome at phone size and checks layout, charts, touch input, export and import. It uses the installed Chrome; set `CHROME_PATH` for another browser. Without Chrome these tests are skipped locally, in the workflow they fail.
Notifications and saving to the device folders still need a check on a real phone.

## Project structure

| File | Purpose |
|---|---|
| `index.html` | the whole app (HTML, CSS, JavaScript) |
| `tailwind.css` | generated stylesheet, rebuild with `npm run css` after changing classes |
| `tailwind.src.css` | Tailwind input file |
| `tailwind.config.js` | maps the theme colours (defined in `index.html`) to Tailwind classes |
| `fonts/` | Barlow, bundled locally, SIL Open Font License |
| `chart.umd.min.js` | Chart.js, bundled locally; after updating `chart.js` in `package.json`, run `npm run chart` |
| `katalog.js` | exercise catalogue, one exercise per line: names, muscles, equipment, drawing and short German instructions; below that the detailed instructions per type of exercise |
| `figuren.js` | animated drawings: one small renderer and the poses of each movement, no image files |
| `assets/` | app icon, turned into all Android sizes during the build |
| `capacitor.config.json` | Capacitor configuration |
| `package.json` | dependencies for the Android build and the tests |
| `harness.js`, `report.js`, `*.test.js` | automated tests |

## Exercise data

The selection of exercises, the English names and the muscle and equipment data come from [free-exercise-db](https://github.com/yuhonas/free-exercise-db) (public domain, Unlicense). The German names and instructions were written for this app. The photos of that project are not included because their copyright is unclear.
