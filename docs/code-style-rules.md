# Code style rules

Conventions used throughout this project.

## TypeScript

- Strict mode is enabled and must stay enabled.
- Prefer `type` aliases for data shapes and `interface` only for props that are extended.
- No `any`. Use `unknown` plus explicit validation at boundaries (backup import, `JSON.parse`).
- Model nullable database fields as `number | null` or `string | null`; never `undefined` inside persisted records.
- Use `import type { ... }` for type-only imports (`verbatimModuleSyntax` is on).
- Keep domain types in `src/types`, database access in `src/db`, side-effectful operations in `src/services`, and pure calculations in `src/lib`.

## React

- Function components only, one component per file, named exports.
- Data access goes through hooks (`useLiveQuery` from Dexie or the small service hooks in `src/hooks`); components never touch the database directly.
- Keep page components focused on composition; extract reusable pieces into `src/components`.
- All interactive controls need an accessible name (`label`, `aria-label`, or visible text).
- Numeric inputs use `inputMode="decimal"` or `inputMode="numeric"` so mobile keyboards match the value type.
- No `useEffect` for derived state; compute during render.

## Styling

- Tailwind CSS v4 utilities only. No CSS modules, no inline `style` except for values computed at runtime (chart colours, progress widths).
- Use semantic colour tokens (`bg-surface`, `text-muted`, `border-subtle`, `text-accent`) instead of raw palette classes so light and dark themes stay consistent.
- Mobile-first: design for a 360 px viewport, then widen. Minimum touch target 44 px.
- Prefer compact layouts and avoid decorative elements.

## Data and calculations

- Weights are stored in kilograms. Conversion happens only at the display/input boundary (`src/lib/units.ts`).
- Historical records snapshot names, muscle groups, and exercise types. Never join history to the live exercise/routine tables.
- Analytics functions are pure and live in `src/lib/analytics`. Components only format their output.
- Every write that spans multiple tables must run inside a Dexie transaction.

## Naming

- Source files use `PascalCase.tsx` for components/pages and `camelCase.ts` for everything else.
- Database tables: plural camelCase (`workoutSessions`).
- IDs: generated with `crypto.randomUUID()` and stored as strings.

## Testing

- Unit and integration tests live next to the code as `*.test.ts(x)` and run with Vitest + `fake-indexeddb`.
- End-to-end tests live in `e2e/` and run with Playwright against a production build.
- Tests must use isolated fixtures; the production database is never seeded with fictional data.
