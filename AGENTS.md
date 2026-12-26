# AGENTS.md

Guidance for coding agents (Claude Code, Codex, Cursor and others) working in this repo. Humans should start with the [README](README.md) and [Development](docs/development.md).

MK Max is a client-only React 19 + TypeScript PWA that plans Mortal Kombat Mobile pack purchases. Read [docs/architecture.md](docs/architecture.md) before changing anything structural, and [docs/how-it-works.md](docs/how-it-works.md) before touching scoring.

## Commands

```sh
npm run dev     # http://localhost:5173
npm test        # Vitest
npm run lint    # oxlint
npm run deadcode # knip: unused files, exports and dependencies
npm run build   # tsc --noEmit, then vite build
```

A change is done when `npm run lint`, `npm run deadcode`, `npm test` and `npm run build` all pass and, if it can change what a screen shows, the README screenshots have been retaken. CI runs lint, the unused-code check, tests and a build on every pull request, and lint, tests and a build again before every deploy. Changes reach `main` only as a squash-merged pull request that is up to date with `main` and whose `check` passed (the owner can override on a pull request), and merging deploys.

## Rules

- **Keep `src/engine.ts` pure.** No React, no `fetch`, no `Date.now()`, no `localStorage`. Pass `now` in. New planning logic goes here with tests in `engine.test.ts`. The Klash Tower builder, `src/klash.ts`, follows the same rule, with tests in `klash.test.ts`.
- **All state changes go through `update(recipe, undoLabel?)`** in `store.tsx`. Give user actions that change or remove data an undo label. A recipe that finds nothing to change (the card, pack or row a tap was for is gone, or already that way) returns `noChange`, and finds rows by id, never by their place on screen.
- **Changing the saved shape or meaning means a migration.** Use the `save-migration` skill (`.claude/skills/save-migration/`). Never pull synced data with `version <= 2`, and never upload a local save loaded at `version <= 2` while sync is on (`savedByOutdatedApp` in `storage.ts`).
- **Update the docs in the same change.** Behaviour goes in `docs/user-guide.md`, scoring and data sources in `docs/how-it-works.md`, structure in `docs/architecture.md`, setup and conventions in `docs/development.md`. Touch the README's Features list only for headline features. After any change that can change what a screen shows (app code, styles, bundled data, runtime dependencies or Tailwind; not tests, docs, `scripts/` or other dev tools alone), retake the README screenshots last, once the code is final (see [Development → Screenshots](docs/development.md#screenshots)).
- **Write like the existing docs and commits.** Plain sentences about what the user sees, no jargon. Commit subjects and PR titles (main squash-merges each PR) start with a Conventional Commits type, `feat`, `fix`, `refactor`, `test`, `docs` or `chore`, then a plain lowercase sentence: "feat: show how many cards each rarity and source filter option would list". Comments explain why, not what.
- **Style with the theme and shared class sets.** Use the colors and sizes from `src/styles.css` and the sets in `src/classes.ts`. Never put two utilities that set the same property on one element at the same breakpoint. Keep phones (below 768px) looking the same; desktop styles go behind `md:` and up. See [Development → Styling](docs/development.md#styling).
- **MK Mobile patch notes go through the `patch-notes` skill** (`.claude/skills/patch-notes/`): it sorts each change into code, automatic, the user's own data, or not modelled, and agrees a plan before editing.
- **Don't add dependencies** without a strong reason. The app has two runtime dependencies and should stay small. Tailwind (`tailwindcss`, `@tailwindcss/vite`) is a dev dependency: it runs at build time and adds nothing to the shipped app. So are Testing Library and jsdom, which only the screen tests use, and yaml, which reads the GitHub workflows in `src/workflows.test.ts`.

## Game rules the code depends on

These aren't obvious from general game knowledge. Don't change them unless asked.

- The Klash Tower (Realm Klash defence) has 5 floors, each 3 characters plus 1 Kameo, from a pool the game deals each season, separate from the user's own cards; each pool card goes on one floor at most. Floor limits: F1 Gold characters F10, Rare gear F9, Gold Kameo; F2 Gold F10 or Diamond F9, Rare F10, Gold Kameo; F3 as F2 plus Epic F9; F4 Gold or Diamond F10, Rare or Epic F10, Diamond Kameo; F5 Diamond F10 only, Rare or Epic F10, Diamond Kameo (`FLOORS` in `src/klash.ts`). Gear: one weapon, armor and accessory each, plus one extra piece of any slot on a Diamond; any gear on anyone, but never pieces of both a character's own Friendship and Brutality sets. A character and a Kameo of the exact same version can't share a floor; two versions of one fighter can. The strongest team goes on floor 5. Battle Modifiers and Tower Talents are picked in game and not modelled.

- The first copy is F0; each level takes one duplicate (F10 = 11 copies). Diamonds max at F10; Gold cards go on to a per-card ascension cap (F10, A5 or A10). The game calls A5 Stage I Ascension and A10 Stage II Ascension; updates move batches of characters to Stage I or Stage II.
- Each ascension step also takes one duplicate (or Fusion Up Kards in its place), plus Ascension Kards (1, 1, 2, … per step). Ascension Kards are a scarce premium item from season passes and aren't tracked or planned; the user ascends whenever they get one. Until then, a duplicate of a Gold card at F10 or past it waits on the card (`Card.waiting`), no more than it can still use; the card isn't maxed in the game, or in the app, until it's ascended, and Kaskets still give it.
- Fusion Up Kards work only from F3 up, cost more per step (Diamond: 1, 2, 3, 4, 5, 7, 10), and each rarity has its own kards.
- Rare and Epic gear is tracked to F3 by default; kards finish it. A card entered (Add card, Paste a list, the pack editor) already at or past F3 while tracked to F3 is saved with Goal Max instead (`entryGoal`); one levelled up to F3 later is done there. Gear only gets its special effect at F10, so when a gear rarity's Track until is Max, its kards finish one piece at a time (fewest kards needed first) and leftovers wait for the next piece; characters keep spreading kards over the cheapest steps. Realm Klash gear is a fixed set of 10 Epic pieces (`REALM_KLASH_GEAR` in `src/engine.ts`, matched by name; no more are coming), always tracked to max and bought with Blood Rubies, one piece at a time in the user's order, before anything else Blood Rubies buy. Never plan kards on it, and Kaskets never give it.
- Some cards can't take Fusion Up Kards at all (summon exclusives like MK1 Noob Saibot). The user marks them **No kards** (`Card.noKards`): no kards are planned or offered, the card is always worked toward max, and every copy after the first is valued at the threshold weight, since packs are the only way to get it.
- Kaskets give one random card of their rarity you don't own, minus the newest cards from the latest update; once you own them all, one you haven't maxed (below its own cap, so ascending Gold counts). Guests and tower or Krypt gear are in the pool.
- Kameos only need owning. Elder challenge Kameos are weighted down because the challenge guarantees one.
- Every card is wanted. Don't add priority tiers ("Must-have", "Skip"); the only reasons a copy is worth more are game mechanics.
- Cards that reach their goal leave the card list. One that leaves at its top level (F10, a Gold card's own cap, or owned for a Kameo) goes on the Maxed record for completion; gear done at F3 isn't maxed, so it doesn't.
- Don't model duplicate refunds, tower or Krypt drops as pack sources, Koins, or guest-event dates. Urgency comes from the pack end dates the user enters or the event schedule provides.
- MK Mobile Base has no CORS. Fetch from it only in `scripts/`, never from the app (hotlinked images are fine).
