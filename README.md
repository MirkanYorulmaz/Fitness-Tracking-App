# FitTrack Pro

Offline-first workout tracker built as a web app (vanilla JS, Tailwind, Chart.js) and packaged for Android with Capacitor.

## Features

- Multiple training plans (variants), each with its own exercises and order
- Set logging with weight and reps, configurable step size per exercise
- Rest timer with presets
- Configurable progress charts (max weight, estimated 1RM, volume, reps and more)
- Training frequency as a weekly grid with summary stats
- Charts and widgets can be reordered with a long press
- JSON backup (export/import) and TXT export

## Privacy

All data is stored locally on the device. There are no accounts, no server requests and no trackers.
The built-in sample data (three days: today, 3 and 7 days ago) is invented.

## Building the APK

The build runs through GitHub Actions (`.github/workflows/build-apk.yml`):

1. Push changes to `main` or start the workflow manually under **Actions**.
2. After about 5–8 minutes, download the `FitTrack-Pro-APK` artifact.
3. Install `app-debug.apk` on your device.

The build produces a debug APK. To install it, you need to allow "Install unknown apps" for the app you open the file with.

## Backup

Before an update, export your data under **Verlauf & Backup → JSON Export** and restore it afterwards with **JSON Import**. Uninstalling the app deletes the local data.

## Tests

Automated tests run in Node with jsdom (a simulated browser) and measure coverage with Istanbul.

    npm install
    npm test        # tests only
    npm run cov     # tests + coverage report

The `Tests` workflow runs on every push and fails if coverage drops below 95 %.
The tests use their own invented fixture data. They check the app logic, not the real look or touch gestures on a device.

## Project structure

| File | Purpose |
|---|---|
| `index.html` | the whole app (HTML, CSS, JavaScript) |
| `tailwind.css` | generated stylesheet, rebuild with `npm run css` after changing classes |
| `tailwind.src.css` | Tailwind input file |
| `chart.umd.min.js` | Chart.js, bundled locally |
| `capacitor.config.json` | Capacitor configuration |
| `package.json` | dependencies for the Android build and the tests |
| `harness.js`, `report.js`, `*.test.js` | automated tests |
