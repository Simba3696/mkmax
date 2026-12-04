---
name: save-migration
description: Bump the MK Max save version and add a one-time migration. Use when a change alters the shape or meaning of AppState (new or renamed fields, new rarities, changed level encoding, data fixes for existing saves).
---

# Save migration

Saved data reaches the app from localStorage, backups and the gist, and all of it goes through `normalize()` in `src/normalize.ts`. A migration runs once, gated on the version it was saved with, so anything the user changes afterwards sticks.

## Do you need one?

- New optional field on a card, pack or rarity with a safe default: no version bump. Older builds keep those objects as they are. But if an older build that ignores the field would plan or delete cards wrongly, bump the version anyway, with no migration step, so sync and Import backup keep older builds off the new data (version 16, `noKards`; see `docs/development.md`).
- New top-level `AppState` field: always bump the version, with no migration step. `normalize()` builds `out` one field at a time, so an older build drops any top-level field it doesn't know and syncs that back (version 17, `maxed`). Default it in `out` (like `gearOrder: s.gearOrder ?? []`).
- Anything that changes existing data (renames, new built-in rarities, changed meaning of a number, fixing bad data): yes.

## Steps

1. In `src/types.ts`, bump the `version` literal on `AppState` and add a short line to its doc comment saying what the new version did.
2. In `src/defaults.ts`, bump the version in `defaultState()`.
3. In `src/normalize.ts`:
   - Set `version` in the `out` object to the new number.
   - Add a step gated on `if (version < N)` with a comment in the same style as its neighbours: what it changes and why it only runs once.
   - Put it before the `out` object if it reshapes raw input, after it if it edits normalized cards, packs or currencies.
4. Add a test in the matching `*.test.ts` that loads an old-version save through `normalize()` and checks the result, plus one showing that a save already at the new version isn't changed again.
5. `src/sync.ts` treats `version <= 2` as an outdated app. Leave that alone.
6. If users will notice the change, describe it in `docs/user-guide.md` or `docs/how-it-works.md`. Note the migration in `docs/development.md` only if it has a story worth keeping (like the 2026-09-28 one).
7. Run `npm run lint`, `npm run deadcode`, `npm test` and `npm run build`. If the change can change what a screen shows, retake the README screenshots last (see `docs/development.md` → Screenshots).

## Pitfalls

- Don't re-add something on every load (a rarity, a tag). Gate it on the version, or deleting it won't stick.
- `normalize()` also runs on data pulled from another device running an older build. Keep migrations idempotent with respect to the version check.
- `pruneDone(out)` runs at the end, so a migration that raises levels can delete cards. That's intended; check the tests cover it.
