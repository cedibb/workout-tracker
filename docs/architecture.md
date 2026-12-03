# Architecture decisions

## Overview

Workout Tracker is a single-page React application compiled by Vite. There is no backend: all
reads and writes go to IndexedDB through Dexie. Routing is hash-based so GitHub Pages can serve the
app from a repository sub-path without server-side rewrites, and the service worker precaches the
build so the app works offline after the first successful load.

```
src/
  pages/        route-level screens
  components/   reusable UI, workout widgets, charts
  hooks/        React state, live queries, timer, PWA state, wake lock
  services/     write operations and backup/restore (side effects)
  db/           Dexie schema and migrations
  lib/          pure calculations and formatting (analytics, units, dates)
  types/        persisted domain models
```

Pages never write to Dexie directly; they call services. Analytics functions in `src/lib/analytics`
are pure and operate on plain arrays, which keeps them easy to test and lets the UI stay thin.

## Data model

Seven tables: `exercises`, `routines`, `routineExercises`, `workoutSessions`, `workoutExercises`,
`workoutSets`, `settings`. The schema is versioned by Dexie (`DB_VERSION`); future changes add a new
`version(n).stores()`/`upgrade()` block rather than mutating version 1.

Indexes deliberately avoid booleans because booleans are not valid IndexedDB keys. `archived` and
`skipped` are filtered in memory (the data sets are small, personal-scale records).

### History snapshots

`workoutExercises` stores `exerciseName`, `muscleGroupSnapshot`, `exerciseTypeSnapshot` and
`restSeconds`; `workoutSets` stores target and actual values. Editing or deleting a routine or
exercise therefore cannot retroactively change a completed workout. History is never joined to the
live exercise or routine tables for display or analytics.

### Prepopulation

Starting a workout reads the routine, then for every exercise looks up the most recent completed
session containing it (`getLastPerformance`). Per set index, the previous actual weight/reps (or
duration) is used; otherwise the routine target is used. Everything is written to the session
immediately, so a refresh restores exactly what was on screen.

## Units

Weights are stored in kilograms (`KG_PER_LB = 0.45359237`, two decimals). The display unit only
affects formatting and input parsing; changing the setting never rewrites stored values. Volume is
weight × reps in kilograms, so it is converted for display with the same factor. Input parsing
accepts both `.` and `,` as decimal separators and mobile keyboards use `inputMode`.

## Rest timer

The timer stores an absolute `endsAt` timestamp and a paused `remainingMs`, never a per-second
countdown. A 250 ms interval only re-renders the clock; remaining time is always
`endsAt - Date.now()`. Consequently backgrounding the tab, locking the screen or reloading cannot
drift. State is mirrored to `localStorage`, so a reload restores the running timer. Finishing plays
a WebAudio beep and triggers `navigator.vibrate` when enabled; both are best-effort and may be
blocked by the browser.

## Analytics

- Volume is only counted for completed `weight-reps` sets: `weight × reps`.
- Estimated 1RM uses Epley: `weight × (1 + reps / 30)`, limited to 1–10 reps; a single rep uses the
  lifted weight. Values are labelled as estimates.
- Muscle-group aggregates use the primary muscle group snapshot to avoid double counting.
- Weeks start on Monday. Streaks count consecutive weeks with at least one workout; the current
  streak stays alive until the current week ends.
- Charts use Chart.js with a thin React wrapper; the analytics page is lazy-loaded so Chart.js does
  not weigh down the workout screen.

## PWA update strategy

`registerType: 'prompt'` with `clientsClaim: true`/`skipWaiting: false`. Claiming on activation makes
the very first visit offline-ready; a waiting service worker is only activated when the user presses
"Update" on the banner. The banner is hidden while a workout
is active, and nothing reloads the page automatically mid-workout. Updating the service worker does
not touch IndexedDB, so workout data survives app updates.

## GitHub Pages and base path

`vite.config.ts` reads `BASE_PATH` (default `/`). The deploy workflow passes
`/${repository-name}/`, so the built asset URLs, manifest scope, SW scope and `start_url` are all
correct for repository hosting. Hash routing means deep links like `/#/history/<id>` never require a
server rewrite.

## Data safety

Persistence is requested through `navigator.storage.persist()`. Chromium browsers show no prompt and
answer `true`/`false` from their own heuristics; Firefox shows a prompt; Brave always refuses and
reports a Chrome user agent, so it is identified through `navigator.brave.isBrave()` and given
specific guidance instead of a request button that cannot succeed. Because the call can be refused
without any visible browser UI, the app always reports the result and re-reads
`navigator.storage.persisted()` on focus so the status can flip to "Granted" after installation.

### Import versus restore

Two different operations share the same file format:

- **Import** (`services/importLibrary.ts`) merges a library into existing data. It writes inside a
  single transaction, assigns new identifiers to everything it inserts, maps routine references to
  either the new exercises or an existing local exercise with the same name, skips any routine or
  exercise whose name already exists, and ignores recorded sessions. Repeating an import is a no-op,
  and a failure rolls the whole transaction back.
- **Restore** (`services/backup.ts`) wipes every table and writes the file verbatim, so it
  reproduces the exporting device exactly.

Both validate first (`validateBackup`), so malformed files never reach a write.

Export produces a versioned JSON file containing every table plus schema version and timestamp.
Import validates the structure, enum values, types and cross-table references before a single
transaction clears and rewrites all tables; a failure rolls the transaction back. Restore and
"delete all data" both require explicit confirmation. The app requests persistent storage when
supported.

## Browser limitations

- Background audio and vibration cannot be guaranteed when the device is locked or the browser
  suspends the page. The timer remains accurate because it is deadline-based.
- Screen Wake Lock is unsupported on iOS Safari and may be denied elsewhere; it is opt-out.
- Vibration is unavailable on iOS.
- Web Push and background sync are not used (not required by the product).
- Persistent storage may be denied; Settings shows the status and lets the user request it.
- Private browsing modes may discard IndexedDB data when the session ends.
