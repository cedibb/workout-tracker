# Workout Tracker

A minimalist, mobile-first workout tracking Progressive Web App. It replaces a spreadsheet routine
with an interactive checklist, an integrated rest timer, workout history and locally calculated
analytics.

- **Offline first:** works without a network after the first load.
- **Local only:** all data lives in IndexedDB on your device; there is no backend, account, telemetry
  or cloud sync.
- **Installable:** runs in standalone mode on Android and desktop Chromium; hash routing keeps
  GitHub Pages hosting simple.

## Features

- **Exercises:** custom exercises with primary/secondary muscle groups, three exercise types
  (weight & reps, bodyweight & reps, duration), default rest and notes. Create, edit, archive and
  search.
- **Routines:** unlimited routines with per-exercise sets, per-set rep/weight/duration targets, rest
  times, drag-and-drop ordering, duplication, archiving and deletion.
- **Active workout:** set-by-set checklist with previous-performance display and prepopulation,
  one-tap set completion, add/remove sets, skip exercises, add unplanned exercises, auto-save,
  refresh/crash recovery, partial completion and a live workout clock.
- **Rest timer:** automatic after each set, deadline-based (accurate across app switching), add or
  subtract 15 seconds, pause/resume, restart, skip, sound and vibration where supported, optional
  screen wake lock.
- **History:** chronological sessions with duration, sets, exercises and volume; filters by date,
  routine and exercise; open, edit and delete recorded workouts.
- **Analytics:** overview totals, per-exercise progression, max weight and Epley estimated 1RM,
  volume per workout/week/month/exercise/muscle group, muscle-group set distribution, consistency
  heatmap, weekday frequency and personal records.
- **Settings:** system/dark/light theme, kg/lb display, default rest, timer sound/vibration/wake
  lock, JSON backup export/restore, persistent-storage status, delete-all-data, version.
- **Library import:** merge routines and exercises from a JSON file without touching existing data.
- **PWA:** manifest, maskable icons, service worker precache and a controlled update prompt that
  never reloads the page during an active workout.

## Tech stack

React 19 + TypeScript, Vite, Tailwind CSS v4, Dexie (IndexedDB), Chart.js, Lucide icons,
vite-plugin-pwa, Vitest and Playwright. No backend and no paid services.

## Local installation

Requirements: Node.js 22 or newer and npm.

```bash
git clone <your-repository-url>
cd workout-tracker
npm ci
npm run dev
```

The dev server prints a local URL (default `http://localhost:5173`). The service worker is not
active in development; use the production preview to test offline/install behaviour.

## Development commands

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the Vite dev server with HMR |
| `npm run build` | Type-check and build the production bundle to `dist/` |
| `npm run preview` | Serve the production build locally |
| `npm run typecheck` | Run the TypeScript project build only |
| `npm run lint` | Run oxlint |
| `npm test` | Run unit/integration tests (Vitest + fake-indexeddb) |
| `npm run test:watch` | Run Vitest in watch mode |
| `npm run test:e2e` | Build, preview and run Playwright end-to-end tests |
| `npm run icons` | Regenerate PNG icons from the SVG sources |

## Production build

```bash
npm run build
npm run preview
```

For a repository sub-path (as used by GitHub Pages):

```bash
BASE_PATH=/workout-tracker/ npm run build
BASE_PATH=/workout-tracker/ npm run preview
```

`BASE_PATH` must start and end with `/`. It configures Vite's asset URLs, the manifest `scope` and
`start_url`, and the service worker.

## GitHub Pages deployment

1. Push the project to a GitHub repository with `main` as the default branch.
2. In the repository, open **Settings → Pages** and set **Source** to **GitHub Actions**.
3. The workflow in [.github/workflows/deploy.yml](.github/workflows/deploy.yml) runs on every push
   to `main`: it installs dependencies, type-checks, runs unit tests, builds with
   `BASE_PATH=/${repository-name}/`, uploads `dist` and deploys it.
4. The app is available at `https://<user>.github.io/<repository>/`.

No secrets or environment variables beyond the automatically provided repository name are needed.
Pull requests and feature branches run the separate CI workflow (lint, type-check, unit and
end-to-end tests).

## Installing on Android

1. Open the deployed URL in Chrome (HTTPS is required for installation and service workers).
2. Use the browser menu and choose **Install app** / **Add to Home screen**.
3. Launch it from the home screen: it starts in standalone mode, works offline and keeps its data.

Application updates are offered through an in-app banner. Press **Update** when you are not in the
middle of a workout; the page reloads into the new version and local data is preserved.

## Import, backup and restore

Because data is local, back it up regularly — especially before clearing browser data, changing
phones or reinstalling the app.

### Import routines (non-destructive)

Routines → **Import** (or Settings → **Import routines**) reads a JSON file exported by Workout
Tracker and **adds** what it contains:

- Routines and exercises whose name does not exist locally are created with fresh identifiers.
- Items whose name already exists are skipped and left exactly as they are (names are compared
  case-insensitively); routines pointing at a skipped exercise reuse the local one.
- Recorded workout sessions in the file are **ignored** — import only brings in routine templates.
- A preview lists exactly what will be added and skipped, and importing the same file twice is a
  no-op. Nothing is deleted, so it is safe to use on a device that already has data.
- Invalid or corrupted files are rejected before anything is written.

CSV import is intentionally not supported; use the JSON format above.

### Export and restore (full backup)

- **Export:** Settings → **Export backup** downloads
  `workout-tracker-backup-YYYY-MM-DD.json`, containing exercises, routines, routine exercises,
  workout sessions, workout exercises, workout sets, settings, the schema version and a timestamp.
- **Restore:** Settings → **Restore backup**, choose a previously exported file, review the
  summary and confirm. Restore validates the file (structure, types, schema version, references)
  and **replaces all local data** atomically; invalid or corrupted files are rejected before
  anything is deleted.

## Known browser limitations

- Background audio and vibration may not fire while the phone is locked or the browser suspends the
  page. The rest timer still shows the correct time because it stores an absolute deadline.
- Screen Wake Lock is not available on iOS Safari; the setting is simply ignored there.
- Vibration is Android-only.
- Persistent storage may be denied by the browser, and the behaviour differs per engine:
  - **Brave** always refuses `navigator.storage.persist()` for privacy and shows no prompt. The app
    detects Brave and says so instead of offering a button that cannot work; disable "Forget me when
    I close this site" and clearing on exit, and rely on exports.
  - **Chromium-based browsers** (Chrome, Edge, Opera, Samsung) decide silently from heuristics
    (installed app, bookmark, notifications, engagement).
  - **Firefox** shows a permission prompt.
  - **Safari**, especially on iOS, does not support the API.
  Settings reports the real outcome for the detected browser and re-checks the state whenever the
  app regains focus.
- Private browsing may discard local data when the session ends.
- The app never syncs between devices. Use export/restore to move data manually.

## Testing

- Unit and integration tests cover analytics calculations, unit conversion, date helpers, the rest
  timer state machine, workout services, routine snapshot behaviour and backup validation/restore.
- Playwright covers the full routine → workout → history → analytics flow, reload recovery of an
  active workout/timer, unit switching, and merging an imported routine file (including invalid
  files and repeat imports).
- Tests use isolated databases; no fictional workouts are ever written to a real user database.

## Project structure and decisions

See [docs/architecture.md](docs/architecture.md) for the data model, snapshot strategy, unit
handling, timer design, PWA update strategy, GitHub Pages base-path handling and browser
limitations. Coding conventions live in [docs/code-style-rules.md](docs/code-style-rules.md).

## Privacy

There is no server component. Workout data never leaves the browser unless you export a backup file
yourself. The source code can be public; the data remains on your device.
