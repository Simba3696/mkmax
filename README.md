# MK Max

**A pack planner for Mortal Kombat Mobile.** Tell it which cards you're maxing, what's in the store and how much currency you have, and it works out which packs to buy, in what order, and where your Fusion Up Kards should go.

**[Open the app →](https://simba3696.github.io/mkmax/)** It runs in any modern browser. Add it to your home screen to use it like a native app, offline included.

[![Deploy](https://github.com/Simba3696/mkmax/actions/workflows/deploy.yml/badge.svg)](https://github.com/Simba3696/mkmax/actions/workflows/deploy.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

<p align="center">
  <img src="docs/screenshots/plan.png" width="260" alt="Plan: what to buy with each currency">
  <img src="docs/screenshots/packs.png" width="260" alt="Packs: the store, with one-tap purchase logging">
  <img src="docs/screenshots/cards.png" width="260" alt="Cards: your tracked cards, with Tower gear and Maxed a tap away">
</p>

<details>
<summary>On a tablet and a desktop</summary>

<p align="center">
  <img src="docs/screenshots/plan-tablet.png" width="260" alt="Plan on a tablet, with the side rail">
  <img src="docs/screenshots/packs-tablet.png" width="260" alt="Packs on a tablet">
  <img src="docs/screenshots/cards-tablet.png" width="260" alt="Cards on a tablet">
</p>

<p align="center">
  <img src="docs/screenshots/plan-desktop.png" width="800" alt="Plan on a desktop: Wallet and What to buy beside Priority targets and Pack ranking">
  <img src="docs/screenshots/packs-desktop.png" width="800" alt="Packs on a desktop, two columns of packs">
  <img src="docs/screenshots/cards-desktop.png" width="800" alt="Cards on a desktop, two columns of cards">
</p>
</details>

## Features

- **Purchase plan.** For each currency (Souls, Blood Rubies, Dragon Krystals, or any you add) it recommends what to buy, putting limited-time packs first, and tells you when to save for a pack that hasn't started yet. Tap a pack to jump to it, or log a purchase without leaving the plan. With a daily income set, it says when you'll afford what it's saving for.
- **Pack ranking.** Compares packs by expected value per cost, showing your chance of each card you need per buy and about how many buys a copy takes. Kaskets are valued from the cards you don't own yet, so their odds update as you unlock cards.
- **Fusion Up Kard plan.** Spends character kards on the cheapest steps first, through ascension for Gold cards. Set a gear rarity to track to max and it finishes that gear to F10, one piece at a time (except Realm Klash gear, which Blood Rubies buy).
- **Blood Ruby gear order.** Maxes the Realm Klash gear one piece at a time, in an order you choose, before any other Blood Ruby buy, and forecasts the date each piece and the whole set will be maxed.
- **Ending-soon badge.** The Packs tab, and the home-screen icon where the phone supports it, counts planned packs that end within a day.
- **Live shop schedule.** Packs on sale or coming up, Elder challenge dates and Realm Klash season ends come from [MK Mobile Base](https://mkmobilebase.com/) and are refreshed daily.
- **Klash Tower planner.** Tick the season's Realm Klash pool and it fills all 5 defensive floors, characters, Kameos and gear within each floor's limits, the strongest team on floor 5, with pins for cards you want on a floor. Turn it on in Settings.
- **Completion.** Maxed cards go on a record, with how much of each rarity MK Mobile Base lists you've maxed. Paste in cards you maxed earlier.
- **Card art and rarities.** Looked up automatically from MK Mobile Base and the [MK Mobile wiki](https://mortalkombat-mobile.fandom.com/).
- **Quick entry.** Paste a whole card list, split even-pool odds across cards in one go, and log a purchase with one tap. Undo works on all of these. Sort packs by end time or currency and cards by rarity, fusion level or name, and fold away Plan and Settings cards you don't need.
- **Works on tablets and desktops too.** The tabs move to a side rail, and wider screens get extra columns.
- **Private by default.** Your data stays in your browser. Optional sync between devices uses a secret GitHub Gist that you own.

## How it decides

Every copy of a card gets a value based on where it takes the card: unlocking it, reaching F3 (where Fusion Up Kards start to work), normal fusion, or steps your kards would cover anyway. Guest cards get extra weight, and Kameos and Elder challenge Kameos get less. A pack's value is the expected value of its drops. The planner keeps buying the pack with the best value per cost, updating your expected progress after each buy so repeat buys count for less. When the best pack costs more than you have left, it holds the currency for that pack instead of spending it on weaker ones. Every weight and fusion cost can be edited in Settings.

The full model is in [How it works](docs/how-it-works.md).

## Documentation

- [User guide](docs/user-guide.md): getting started, a glossary, each tab and Settings, sync, offline use, what's tracked for each rarity, and what to do when something looks wrong
- [How it works](docs/how-it-works.md): scoring, the event schedule, and where card images come from
- [Architecture](docs/architecture.md): how the app fits together, the planner, sync, and the design decisions behind them
- [Development](docs/development.md): setup, tests, project layout, migrations, hosting

## Quick start

```sh
npm install
npm run dev     # http://localhost:5173
npm test
npm run lint
npm run deadcode  # unused files, exports and dependencies (knip)
npm run build   # installable PWA in dist/
```

Built with React 19, TypeScript, Vite, Tailwind CSS v4 and `vite-plugin-pwa`, linted with oxlint and tested with Vitest. Pull requests merged into `main` deploy to GitHub Pages through GitHub Actions.

## License

[MIT](LICENSE).

## Credits

Card art, rarities and the event schedule come from [MK Mobile Base](https://mkmobilebase.com/), which mirrors [mkmobileevent.com](https://mkmobileevent.com). The wiki fallback uses the [MK Mobile wiki](https://mortalkombat-mobile.fandom.com/). Images aren't copied into this repo; they're loaded from those sites.

MK Max is an unofficial fan project and isn't affiliated with or endorsed by Warner Bros. Games or NetherRealm Studios. Mortal Kombat and all related names and art are trademarks of their owners.
