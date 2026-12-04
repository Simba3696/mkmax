# Development

## Setup

```sh
npm install
npm run dev       # http://localhost:5173 (also reachable from your phone on the same Wi-Fi)
npm test          # Vitest: engine and data tests, plus screen tests
npm run lint      # oxlint (correctness rules and React hooks rules)
npm run build     # type-check and production build in dist/ (installable PWA)
npm run catalog   # refresh public/catalog.json from MK Mobile Base and the MK Mobile wiki
npm run events    # refresh public/events.json from MK Mobile Base
npm run deadcode  # knip: unused files, exports and dependencies
```

`npm run deadcode` runs [knip](https://knip.dev/), and every pull request runs it in CI right after lint, so an unused file, export or dependency fails the check: delete it, or use it. The `knip` section of `package.json` tells knip that `jq`, which the deploy status tests in `src/workflows.test.ts` and the deploy workflow's catalog and schedule checks run, is a system tool rather than a missing package.

## Linting

`npm run lint` runs [oxlint](https://oxc.rs/docs/guide/usage/linter) with `.oxlintrc.json` and fails on warnings as well as errors (`--deny-warnings`), so a missed hook dependency can't merge. Both workflows run it before the tests: `ci.yml` on every pull request and `deploy.yml` before every deploy. It's oxlint rather than ESLint because typescript-eslint doesn't support TypeScript 7 yet. The config turns on the correctness rules plus `rules-of-hooks` and `exhaustive-deps`. It turns off `react/refs`, because the app uses the "latest ref" pattern (a ref updated during render so effects see the newest callback) on purpose, and `react/set-state-in-effect`.

## Tests

Planning, scoring and saved-data logic is tested in plain `*.test.ts` files next to the code, mostly `src/engine.test.ts`. Screens are tested in `*.test.tsx` files with [Testing Library](https://testing-library.com/docs/react-testing-library/intro/) in jsdom: each starts with `// @vitest-environment jsdom`, so the logic tests keep running in Node. A screen test renders the real `StoreProvider` and `PlanProvider` with a save seeded in `localStorage`, stubs `fetch` so the catalog and event schedule stay offline, and clears `localStorage` afterwards. Testing Library, jsdom and yaml (which reads the GitHub workflows in `src/workflows.test.ts`) are dev dependencies; nothing of them ships. jsdom needs Node 22.22 or newer (24.15 or newer on Node 24), so update Node if the screen tests fail to start; that also covers `npm run catalog`, which imports the app's `src/names.ts` and needs Node 22.18 or newer to run TypeScript as is. `src/klash.season.test.ts` builds the Klash Tower from `src/klash.season.json`, a snapshot of the catalog and a real season's pool, and pins the floors it builds, so a change to the builder or its scoring constants shows up there as a diff to read; when you tune the constants on purpose, update the expected floors in that test. New tests open with a `// Value:` comment saying what they protect and what would make them fail; many older tests don't have one yet, so add one when you change them. Vitest skips Claude Code worktrees under `.claude/worktrees` and gstack's local `.gstack` folder (`test.exclude` in `vite.config.ts`), since they hold copies of the tests; `.gitignore` keeps `.claude/worktrees` out of lint as well, and `src/pregate.test.ts` checks the Vitest exclude. When you add a test file, also add it to the lists under `package.json`, `package-lock.json`, `tsconfig.json` and `vite.config.ts` in `.gstack/pregate.json`, so gstack's pre-ship check runs every test when those change; `src/pregate.test.ts` fails if a list is missing one. gstack's own ignore files hide `.gstack/` from search tools, so open the file by path; it stays shared because it is tracked, and if it is ever made again, add it back with `git add -f`. The two tests of the deploy status command in `CLAUDE.md` run [jq](https://jqlang.org/), which GitHub's runners have; on a machine without it they're skipped, but CI always runs them.

## Project layout

For how these pieces fit together, see [Architecture](architecture.md). Guidance for coding agents is in [AGENTS.md](../AGENTS.md), with Claude Code skills and agents in `.claude/`.

| Path | What's in it |
|---|---|
| `src/engine.ts` | Scoring, the purchase planner, pack ranking and the Fusion Up Kard plan |
| `src/klash.ts` | The Klash Tower builder: floor limits (`FLOORS`), scoring constants and `buildTower`; pure like the engine |
| `src/types.ts` | The saved data's shape (`AppState`) |
| `src/defaults.ts` | Built-in rarities and their Fusion Up Kard costs, default weights, a new install's data and the sample data |
| `src/challenges.ts` | The hand-kept list of Elder challenge characters, and the retired challenges whose Kameos now come from packs |
| `src/kaskets.ts` | The shop's Kaskets and their rarities, and the hand-kept list of newest cards Kaskets leave out (replaced each game update) |
| `src/normalize.ts` | Save-file migrations (`AppState.version`) |
| `src/store.tsx` | App state, undo, and localStorage persistence |
| `src/planner.tsx` | `PlanProvider` and `usePlan()`: the planner context and plan, worked out once and shared by every view |
| `src/storage.ts` | Reading the save at startup, keeping a copy of one that can't be read, and holding one from a newer version |
| `src/sync.ts` | GitHub Gist sync: the API calls and which copy wins |
| `src/appUpdate.ts` | The service worker and the new-version bar: when a new version counts as ready, and Reload switching to it |
| `src/syncLoop.ts` | When to pull, push or ask, around requests that can overlap edits and disconnects |
| `src/catalog.ts`, `src/wiki.ts` | Card art and rarity lookups (MK Mobile Base, MK Mobile wiki) |
| `src/artCache.ts` | Which card art the service worker keeps for offline use (`CARD_ART`), and the `klash-pool` mark that keeps the Klash Tower pool's art out of it; imported by `vite.config.ts` with its `.ts` extension, which `tsconfig.json` allows (`allowImportingTsExtensions`) |
| `src/names.ts` | Matching card names written different ways (`nameKey`, and the site's typos in `SITE_TYPOS`); kept apart from `catalog.ts` so the engine loads without React, and imported by `scripts/fetch-catalog.mjs` too, which Node runs without a build step |
| `src/events.ts` | Event schedule: shop packs, Elder challenges, Realm Klash seasons |
| `src/cardList.ts` | The parser for **Paste a list…** and **Paste maxed cards…** |
| `src/styles.css` | Tailwind theme tokens (`@theme`: colors, radii, text sizes) and the base styles for buttons, inputs and headings |
| `src/classes.ts` | Shared Tailwind class sets (`card`, `row`, `btn`, `form` and so on) |
| `src/ui.tsx` | Shared components: `Modal` (with a `wide` option), `Chip`, `CardThumb` (with the images that failed to load, which Find images and the Klash tab read through `useBrokenImageUrls` and `useFailedImageUrls`, and their retries), `RarityBadge`, `NumInput`, `ConfirmButton`, `FoldCard`, `useDeviceChoice` (per-device settings like sort order), `kasketLine` (a Kasket's pool in words), and `kardNotes` and `kardFooter` (the Fusion Up Kard plan's notes in words) |
| `src/views/` | One component per tab, plus the pack editor, the Tower gear and Maxed pages, the card search (`CardPicker`, shared by the editor and a Kasket's pull step), the Blood Ruby gear order (`GearOrder`) and the sync panel |
| `scripts/` | Build-time fetchers for the catalog and the event schedule, and `schedule.mjs`, which turns the schedule into `events.json`; all tested (`fetch.test.mjs`, `schedule.test.mjs`) |
| `public/` | Icons, and the bundled catalog and schedule |

## Saved data and migrations

The saved state carries a `version`. When the shape or meaning of saved data changes, bump the version in `src/types.ts`, `src/defaults.ts` and `src/normalize.ts`, and add a step to `normalize()` that runs once for older saves. A migration runs only once, so a change the user makes afterwards (deleting a rarity, removing a tag) sticks. A file with no rarities at all gets the built-in ones before any migration runs, since some migrations add a rarity to the list and would leave it with only those. Sync never pulls or pushes data saved in a higher version than the build's own, Import backup refuses such a file, and a save in the browser from a higher version is shown but never saved over (see [Architecture → State model](architecture.md#state-model)), so a device still on the old build can't save new data back in the old format and make the migration run again. A version can also be bumped with no migration step, when older builds would misread new data: version 16 added **No kards** on cards, which an older build would ignore, planning kards on those cards and deleting a No kards piece at F3, and version 17 added the Maxed record, a top-level field, which an older build would drop and sync back, since `normalize()` builds the saved state one field at a time. Every new top-level field needs a bump for that reason. That refusal only exists in builds from 2026-10-07 on; a device not opened since then could still pull newer data once before it updates. The hold on the browser's own save only exists in builds on version 17 and later. Never revert a version bump: a lower-version build from before version 17 would load and downgrade the newer saves already on each device, later ones would only show them and refuse every change, and the gist would stay on the higher version, so sync would stop until a build with that version ships. Fix forward instead.

**Builds from before 2026-09-28.** Builds from before 12:30 that day (commit `9d1ef68`) treated newer saved data as the old F1-based format and raised every level by one when they synced. A card at F9 then reached F10 and was removed. Current builds never pull data from one of those builds (it's saved as version 2); they upload their own copy over it and show a sync error telling you to reopen MK Max on your other devices so they update. The same bug gave the Kameo rarities a fusion step, so owning a Kameo no longer counted as done; loading the app now takes that step back off.

## Hosting

Every pull request runs `.github/workflows/ci.yml`: lint, knip's unused-code check, tests and a build with the same `/mkmax/` base path the deploy uses, shown on the PR. A ruleset on `main` takes changes only as a squash-merged pull request that is up to date with `main` and whose `check` passed; the repo owner can override it on a pull request, and nobody can push to `main` directly, force-push it or delete it. A pull request's `check` runs that pull request's own copy of every file, so one that changes how the checks themselves run (a workflow, a test, the `package.json` scripts, or any tool config such as `tsconfig.json`, `vite.config.ts`, `.oxlintrc.json`, the `knip` section of `package.json`, `.gitignore` or `.gstack/pregate.json`) can pass without proving anything: read those diffs instead of trusting the check. The repo's Actions settings make workflows from an outside contributor's pull request wait for the owner's approval before they run; nothing in the repo checks that setting. A pull request also runs the build job of `.github/workflows/deploy.yml` (lint, tests, the downloads and a build of the pull request merged with `main`, publishing nothing, in a concurrency group of its own so it never cancels a deploy), which gives gstack's pre-ship check a run of that job for the pull request; the deploy status command in `CLAUDE.md` skips these runs. Merging a pull request into `main` runs the whole of `.github/workflows/deploy.yml`, which lints and tests the app, downloads a fresh card catalog and event schedule, builds it, then publishes it to GitHub Pages at `https://<user>.github.io/<repo>/`. The tests run on the committed catalog and event schedule; the download scripts check the fresh copies themselves. Only the publishing job holds a token that can write to Pages, so dependency code in the build job (the install scripts `npm ci` runs) can't get one; it can still change what the build makes, which the deploy publishes as it is. Each request to MK Mobile Base or the wiki gives up after 30 seconds, and the catalog download as a whole after 5 minutes; either way the deploy falls back to the live copy, except when the wiki, one character's guide or one card's page fails, which only keeps the earlier copy's Team Passives, best teams or page art (see [How it works → Klash Tower data](how-it-works.md#klash-tower-data) and [Card images](how-it-works.md#card-images)). The catalog asks for at most 80 character guides a run, 4 at a time, then at most 10 card pages for art the API doesn't send, one at a time, and starts none of either in its last minute, when it also stops reading the wiki, so none of them can run it out of time. The build and deploy jobs stop after 15 minutes and the last job after 5, so a hung deploy is stopped within minutes instead of running for GitHub's 6 hours (a newer deploy cancels it anyway). A deploy whose catalog or schedule download fell back still publishes, then a last job fails the run, so GitHub tells the owner the data stopped refreshing. In the repo settings, set **Pages → Source** to **GitHub Actions** first. On the free plan, Pages needs a public repo.

The deploy workflow also runs every day at 17:30 UTC to refresh the catalog and the event schedule. If either refresh fails, it deploys the copy that's live again (`PAGES_URL` in the workflow) and the run then fails at its last job, so a red run whose deploy job passed means the catalog or schedule stopped refreshing; its warnings say which. A red run whose deploy job failed or didn't run (the build job failed) published nothing. The catalog is compared with the newest earlier copy, live or committed. If MK Mobile Base really did drop cards, run `CATALOG_ACCEPT_DROP=1 npm run catalog`, which skips that comparison, and commit the fresh `public/catalog.json`; later deploys compare with it. GitHub turns off a public repo's scheduled workflows after 60 days without commits. The deploy workflow then stops running, even on a push or a pull request, and the schedule stops updating. To turn it back on, open the repo's **Actions** tab, pick **Deploy to GitHub Pages** and choose **Enable workflow**.

On 2026-10-25 the app stopped updating itself (the service worker moved from `autoUpdate` to `prompt`, with a Reload bar). Builds from before that can't show the bar, and the new worker no longer takes over by itself, so a device on one of them stays on it until every copy of MK Max on it is fully closed and opened again. That deploy also moved saves to version 18, so such a device pauses sync until then.

## Styling

Styles are [Tailwind CSS](https://tailwindcss.com/) v4 utilities, built by `@tailwindcss/vite` (a dev dependency; nothing ships at runtime). `src/styles.css` defines the theme and removes Tailwind's default palette, so only the app's own colors exist (`bg-panel`, `text-muted`, `border-line`, `text-gold` and so on). It also holds the base look of buttons, inputs, selects and headings.

Repeated looks live in `src/classes.ts` as class sets, such as `card` for a page section or `row` for a list row. Never put two utilities that set the same property (two paddings, two background colors) on one element at the same breakpoint: which one wins depends on Tailwind's output order, not on the order in `className`. Add spacing and layout around a class set rather than overriding it.

## Layout

Below `md` (768px) the app is the phone layout: a header, the page in a column up to 720px wide, and the tab bar at the bottom. From `md` the header goes and the tabs become a left rail, 88px wide with the labels under the icons, and 220px wide from `lg` (1024px). The page can then grow to 1400px, and views add columns at `md`, `lg` and `xl` where there's room. The rail comes after the page in the DOM and is moved first with `order-first`, so the tab order is the same on every screen size. Pop-ups are 640px wide at most; the pack editor uses `Modal`'s `wide` option to grow to 920px from `lg`.

Keep phones unchanged when working on wider screens: put desktop styles behind `md:` and up, and check the phone layout at 390×844.

Only the content area scrolls; the header, the tab bar and the new-version bar (while one is ready) are fixed rows around it, not bars floating over a scrolling page. iPhone Safari can strand floating bars mid-screen when the scroll position jumps during a scroll (as on a tab switch), and this layout avoids that. Code that needs the scrolling area or a pop-up finds it by attribute, not by class: `scrollRoot.ts` looks for `[data-scroll-root]`, and pull to refresh and tab swiping ignore touches inside `[data-modal]`.

## Screenshots

`docs/screenshots/` holds the README images: Plan, Packs and Cards with the sample data (Settings → Load sample data), at 2× scale. `plan.png`, `packs.png` and `cards.png` are the phone shots at 390×844; the `-tablet` ones are 768×1024 and the `-desktop` ones 1440×900. Each shows the top of its tab, with **In the shop** folded on Packs and any MK Mobile Base rarity notice on Cards answered with **Keep mine for all** (or **Keep mine** when only one card disagrees), so the shots show the cards. Retake all nine after any change that can change what a screen shows (app code, styles, bundled data, runtime dependencies or Tailwind; not tests, docs, `scripts/` or other dev tools alone), once the code is final, so they show the latest build.

## Icons

The icon is a gold-ringed red medallion with a double up-chevron. `public/icon.svg` is the source. The PNGs next to it are rendered from it: `icon-192.png` and `icon-512.png` for the manifest, `icon-maskable-512.png` (the mark padded for Android's crop), and `apple-touch-icon.png` (180px). `public/logo-mark.svg` is the medallion without its background tile, used in the header and the side rail. If you change the design, re-render all four PNGs. Phones cache home-screen icons, so remove the app and add it again to see a new one.

The tab icons, and the ones on the Cards, Tower gear and Maxed buttons, are inline SVGs in `src/icons.tsx`. They use the current text color, so the active tab's icon turns red.
