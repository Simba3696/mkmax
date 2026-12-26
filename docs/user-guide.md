# User guide

How to use MK Max day to day, and what it tracks. For the maths behind the plan, see [How it works](how-it-works.md).

**[Open the app](https://simba3696.github.io/mkmax/).** It runs in any modern browser. You don't need the README's Quick start (`npm install`, `npm run dev`); those commands are for developers.

- [Getting started](#getting-started)
- [Words you'll see](#words-youll-see)
- [The screen and getting around](#the-screen-and-getting-around)
- [Cards tab](#cards-tab)
- [Packs tab](#packs-tab)
- [Reading the Plan](#reading-the-plan)
- [Klash tab](#klash-tab)
- [Settings](#settings)
- [What's tracked](#whats-tracked)
- [Your data, offline use and updates](#your-data-offline-use-and-updates)
- [When something looks wrong](#when-something-looks-wrong)
- [Notes for older saves](#notes-for-older-saves)

## Getting started

### Opening and installing

The app lives at [simba3696.github.io/mkmax](https://simba3696.github.io/mkmax/). There's nothing to download or sign up for: open that address in your browser and start adding cards.

To use it like a phone app, install it from your browser. It has no install button of its own:

- **iPhone or iPad:** open it in Safari, tap Share, then **Add to Home Screen**.
- **Android:** open it in Chrome, tap the ⋮ menu, then **Install app** (or **Add to Home screen**).
- **Computer:** in Chrome or Edge, click the install icon at the right of the address bar, or use the menu's **Install MK Max** option.

Once installed, it's called **MK Max**, opens in its own window without the browser's bars, and uses a dark theme. Data is kept per browser (see [Where your data lives](#where-your-data-lives)), and on iPhone and iPad the home-screen app keeps its own copy apart from Safari. So install it before you enter much, or bring your data across with [sync](#sync-between-devices) or **Export backup** and **Import backup**.

- Open it online the first time. After that it opens offline too; see [Offline](#offline).
- It opens on **Plan**. Switching tabs puts `#plan`, `#packs`, `#cards`, `#tower` (the Klash tab) or `#settings` in the address, so a reload or a bookmark keeps your tab. Any other address after the `#` opens Plan, and so does `#tower` while the Klash tab is off. Each tab opens scrolled to the top.

### What a new install already has

- Three currencies, **Souls**, **Blood Rubies** and **Dragon Krystals**, all at 0. Blood Rubies already has a daily income of 65.
- Seven rarities: Diamond, Gold, Epic Equip, Rare Equip, Uncommon Equip, Diamond Kameo and Gold Kameo. **Has guest cards** is on for Diamond, Gold and both Kameos.
- No cards, no packs, the default priority weights, and 0 Fusion Up Kards for every rarity. The weights set how much the planner favours things like guest cards and reaching F3; you don't need to change them. See [Priority weights](#priority-weights).

You don't need to create currencies or rarities. You can rename, remove or add them in Settings.

### Trying it with sample data

Settings → Data → **Load sample data** loads a small made-up set:

- 10 cards, such as MK11 Sub-Zero and Guest Rambo.
- 4 packs: three ending 2 to 6 days from now, and one permanent.
- 1200 Souls, 900 Blood Rubies and 3 Diamond kards.

It **replaces everything** you've entered, and there's no Undo. With sync on, it's uploaded to your other devices too. When you're done looking, use **Erase everything** to start your own data.

### Setting up, in order

New to the terms? Skim [Words you'll see](#words-youll-see) first.

1. **Cards first.** Add the cards you're working on and their current fusion level. **Paste a list…** adds many at once.
   - A pack's drop picker only lists cards already on Cards, so add cards before packs. (The pack editor can also add a card; see [Adding a card from the editor](#entering-a-pack-from-its-info-screen).)
   - Add every card you're still maxing. Add Kameos only if you don't own them yet. A pack is only worth what the cards you track in it are worth.
   - Epic and Rare gear only needs adding while it's below F3, since kards finish it from there. Gear you add at F3 to F9 would be done the moment it's saved, so it's tracked on to F10 instead: its **Goal** is set to Max (if you mistyped the level, lower it with − first, then set its Goal back to F3: at F3 or above an F3 goal counts as done and removes the card). At F10 a piece is already done, so **Add** is greyed out. Gear you level up to F3 later still counts as done there, unless it's marked **No kards** (see [A card on the list](#a-card-on-the-list)). To have the Kard plan finish every piece, set that rarity's **Track until** to Max in Settings → Fusion rules.
   - **Not owned** is its own level, below F0.
   - For each Gold card, set **Max** to **F10 (no ascension)**, **A5 (Stage I)** or **A10 (Stage II)**, as the card shows in the game. New and pasted Gold cards start at A10, so a card that doesn't ascend will otherwise ask for 10 copies too many and is never removed at F10.
   - See [Cards tab](#cards-tab).
2. **Packs.** Add the packs in the store, with the drop rates from each pack's in-game info screen.
   - Start from **In the shop** (the foldable card near the top of Packs, under the season box) → **Add**. It fills in the name, currency, cost, purchase limit and dates. You add the odds, fix **Cards per purchase** (it always comes in as 1), fix a cost of 0, and tick **Store item** for single-card store items. Kaskets come in ready, with no odds to add, unless you've deleted the rarity they give. In the shop doesn't show when the event schedule hasn't loaded or has nothing new to suggest. Otherwise use **+ Add pack**.
   - A pack with no drop chances is worth nothing to the plan. Kaskets are the exception: the app works out their odds itself.
   - See [Entering a pack](#entering-a-pack-from-its-info-screen).
3. **Wallet on the Plan.** Enter your currency balances and Fusion Up Kards in the Plan's Wallet card. The plan then shows what to buy. Only Diamond and Gold have kard boxes by default: gear stops at F3 and you finish it with kards in the game yourself. To have the plan finish gear to F10, set Epic or Rare's **Track until** to Max in Settings → Fusion rules. See [Wallet](#wallet).
4. **Optional extras, once:**
   - Each currency's daily income (Settings → Currencies).
   - **Guest** ticks on guest cards.
   - Realm Klash gear: add each piece as Epic Equip and as a Blood Ruby **Store item**, then set the order in Settings → Blood Ruby gear order. The app knows the 10 Realm Klash pieces by name (Bloody Shokan Armor; Bloody Tomahawk; Bloody Voodoo Doll; Datusha, Bane of the Moroi; Devastator; Blaze's Life Force; Moloch's Ball and Chain; Shadow Sash; Shang Tsung's Stone; Sindel's Signet Ring), so they're always tracked to F10 and the Kard plan never spends kards on them, whatever their Goal or store items.
   - The Realm Klash season end on Packs, only if the event schedule doesn't set it.

### The Get started card

Until you have at least one card and one pack, the Plan shows only a **Get started** checklist and the Wallet boxes. Steps 1 and 2 are crossed out once done. **Cards**, **Packs** and **Settings** in it are links.

- Step 3 asks for your currency balances and Fusion Up Kards, in the Wallet just below.
- Its last line points you to Settings to load the sample data and try the app first. See [Trying it with sample data](#trying-it-with-sample-data).

### What a working plan looks like

The Plan's sections, top to bottom:

- **Wallet:** your balances and kards.
- **What to buy:** how many of each pack to buy with each currency.
- **Fusion Up Kard plan:** where your kards should go.
- **Elder challenges:** challenge Kameos you need whose challenge is on or coming up.
- **Priority targets:** the cards whose next copy is worth most.
- **Pack ranking:** every pack compared by value per cost.

Each is explained under [Reading the Plan](#reading-the-plan).

## Words you'll see

| Word | What it means |
|---|---|
| **F0, F3, F10** | Fusion levels. Your first copy of a card is F0, and each level after that takes 1 duplicate. So F10 from nothing is 11 copies, and F3 is 4. |
| **Not owned, "—"** | You don't have the card yet. The level stepper shows it as "—". |
| **A1 to A10** | Ascension: Gold levels past F10, one copy each, up to the card's **Max**. |
| **Waiting** | Copies of a Gold card at F10 or past it that the game holds on the card until an Ascension Kard ascends it. |
| **Copies** | Chips like "5 to F10" and "2 to F3" count the copies still needed (including the first copy if you don't own the card), not levels. |
| **Fusion Up Kards (kards)** | An in-game item that raises a card one fusion step without a duplicate. They work from F3 up, each rarity has its own, and steps get more expensive toward F10. |
| **Kard threshold** | F3, the level where kards start to work. |
| **Kinds** | Diamond and Gold are characters. The "Equip" rarities are equipment (gear). Kameos are support cards, tracked only until you own one. |
| **Guest card** | A Diamond, Gold or Kameo card that's only in packs during its event. It counts 1.5× by default. |
| **Elder challenge** | A challenge event that comes around now and then and gives that character's Gold Kameo. |
| **Krypt gear, tower gear** | Gear you farm rather than buy, tagged with where it comes from. |
| **Realm Klash** | The Blood Ruby store, with 2-week seasons. Realm Klash gear is the Epic gear it sells, which stays from season to season and which you buy to max. |
| **Currencies** | Each has its own balance and is planned on its own, but card progress is shared across them. |
| **Store item, random pack** | A store item gives one guaranteed copy of a single card per purchase, so buying it adds that copy to the card. A random pack rolls a drop list, so you log what you pulled. |
| **Chance, cards per purchase** | Chance is the % per roll, copied from the in-game info screen. Cards per purchase is how many rolls one buy gives. |
| **Even pool** | One odds line shared by a group of cards ("X% for one of these"). |
| **Kasket** | A shop pack that gives one random card of a rarity you don't own, or one you haven't maxed once you own them all. The app works out its odds from your cards. See [Kaskets](#kaskets). |
| **Value, value per buy, efficiency** | Scores with no unit. See [Pack ranking](#pack-ranking). |
| **Limited-time pack, permanent** | A limited-time pack has an end date. A permanent pack has none. |
| **Buy, Buy first, Save for, Next, Next best** | Lines in What to buy. See [What to buy](#what-to-buy). |

## The screen and getting around

### Phones

A header across the top shows **MK MAX**, "Pack planner" and, with sync on, the sync pill. A bar along the bottom has **Plan**, **Packs**, **Cards**, **Klash** (only with Settings → Klash Tower on) and **Settings**. The current tab has a red line and a red icon. Tap the **MK MAX** logo to go back to the Plan; on the Plan it scrolls back to the top.

### Tablets and desktops

On tablets and computers (768px wide and up), the tabs move to a rail on the left: Plan, Packs, Cards and Klash (when it's on) at the top, and the sync pill and **Settings** at the bottom. On wider screens the rail is wider and shows the full logo. The logo at the top of the rail goes to the Plan, as on phones. Pages flow into columns on wide screens.

Swiping and pull to refresh need a touch screen. With a mouse, reload the page, or use Settings → **Sync now**.

### Switching tabs

Tap a tab, or swipe left or right on the page. The page follows your finger; let go past about a quarter of the screen (or flick) and it slides to the next tab, otherwise it springs back. Tapping a tab slides the same way. With Reduce Motion on, tabs switch without the slide. Swipes that start on a text field, inside a pop-up, on something that scrolls sideways, or right at the screen edge (where iOS has its own back gesture) are ignored.

The order is Plan, Packs, Cards, Klash (when it's on), Settings. Swiping doesn't wrap from Settings back to Plan.

### Pull to refresh

Pull down from the top of any page. It re-reads the event schedule and the card catalog (new cards and art from the daily deploy) and checks for a new version of the app; with sync on, it also syncs now. It doesn't reload the page, so nothing you're typing is lost. The spinner only waits for the sync and the schedule (a sync GitHub doesn't answer gives up after 30 seconds and says so); new cards, art and a new version show up by themselves once found. It doesn't work inside a pop-up.

It works only on touch screens, and only when the page is scrolled to the top. The ↻ turns gold when you've pulled far enough.

### Folding cards

Tap a card's heading on Plan (Wallet, What to buy, Pack ranking and so on) or Settings (Fusion rules, Currencies, Sync and so on) to fold it; tap again to open it. Folded cards stay folded on that device.

### Pop-ups

Pop-ups (like the pack editor) sit above the rest of the app and scroll on their own, so the buttons at the bottom can always be reached. Tapping outside one doesn't close it, so a stray tap can't throw away a half-entered pack; use ✕ or Cancel. The Escape key also closes one without saving. With a keyboard, Tab stays inside the pop-up, and closing it puts you back on the button that opened it. Saving a pack has Undo.

### Two-tap buttons

**Delete**, **Clear expired**, **Ended early**, **Disconnect this device**, **Load sample data**, **Erase everything**, **Discard it** (for unreadable saved data), **✕** on the [Maxed](#maxed) page, **Clear pool** on the [Klash tab](#klash-tab), and a rarity's **Remove** when it has cards on the Maxed record need two taps. The first tap changes the button to **Tap again to confirm** for 3 seconds, and only a second tap within those 3 seconds acts, once: a later tap starts over, and so does one after going to another tab and back. Cards, Tower gear and Maxed stay open behind each other, so a quick switch between them keeps the 3 seconds running.

### Undo

After a purchase, deleting a pack or card, clearing expired packs, or a card being removed for reaching its goal, an **Undo** bar shows for 8 seconds. It puts everything back as it was before that action, so a card added from Add card while it shows comes out too; the bar then names the card first. Each card added that way starts the 8 seconds again, so adding cards one after another keeps the bar up, and one Undo then takes every one of them out as well. For a random pack, that includes the + taps on pulled cards. The bar goes away if a sync brings in changes from another device.

- The bar has **Undo** and ✕ (to close it). They act on the change the bar showed when you pressed them: if pressing one finishes something you were typing (a new tower name) and that puts a new change in the bar, the new one shows instead, for you to undo or close.
- The 8 seconds only count while MK Max is showing. Switch to another app and back, and the bar shows for the full 8 seconds again.
- It also appears for saving a pack ("Saved …"), hiding a shop pack ("Hid …"), pasting a list ("Added N cards, updated M"), pasting maxed cards ("Added N to Maxed") or removing one from the Maxed record, switching cards to MK Mobile Base's rarity ("rarity change for N cards"), **Find images** ("Find images: new art for N cards"; if another Undo showed up while it was looking, it joins that one, which then takes back both), ending a Realm Klash season early, moving a rarity up or down ("Moved …"), removing a rarity or currency, **Reset weights**, turning a rarity's kards off while it tracks to the kard threshold, turning the Klash tab on or off, and on the Klash tab unticking a card, **Clear pool**, a pin or unpin, **Remove it**, and a new season clearing the pool (ticking a card has no Undo).
- Only the latest change can be undone.
- Undo puts back the whole app as it was, so anything else you changed while the bar was up (like a balance) is undone too.
- **Import backup**, **Load sample data**, **Erase everything** and a sync download clear the bar and can't be undone.
- **−1** on a pack has no Undo bar of its own.
- If a + in **What did you pull?** maxes a card, the bar then undoes only that tap.

### Sync pill

Shown only while sync is on. It reads "Sync on" or "Synced" and a time (green), "Syncing…" (grey), or "Sync error" or "Sync needs you" (red). Tap it to open Settings. See [Sync between devices](#sync-between-devices).

### Ending soon

The Packs tab shows a red count of packs the plan says to buy that end within 24 hours. Where the device supports app badges for installed web apps (for example desktop Chrome or Edge), the app icon shows the same count. It counts only packs in **What to buy**, not every pack ending within a day.

## Cards tab

### Cards, Tower gear and Maxed

Three buttons across the top, each with its own icon, switch between your card list, the [Tower gear](#tower-gear) view and the [Maxed](#maxed) record. Tapping the **Cards** tab again while you're on it switches between the card list and Tower gear, and starts the page at the top; from Maxed it goes back to the card list. Coming from another tab, it always opens on **Cards**, and a quick double tap just opens it rather than going straight on to Tower gear. Switching between them keeps anything you'd typed on the card list (a card you were adding, a pasted list, a search).

### Add card

- **Name:** use the card's full in-game name, character and variant ("Sub-Zero, Klassic" or "Klassic Sub-Zero": word order doesn't matter). Art lookup and Elder challenge tagging match on those words, so a missing or misspelled variant is what breaks them. Enter adds the card. **Add card** doesn't check for duplicates; **Paste a list…** does.
- **Rarity:** the list and its order come from Settings → Fusion rules. It starts on the first one (Diamond) and stays on whatever you picked last. Changing it resets the level, Goal and Max. If another device removes the rarity picked here, the box switches to your first rarity, with its level, goal and Max back at their defaults, and Add puts the card there. Which other fields show depends on the rarity's kind.
- **Current level:** Not owned, F0 to F10, and A1 to A10 for Gold. It starts at Not owned and goes back to Not owned after each add, so set it for every owned card. Hidden for Kameos, which always start not owned. At the card's top level **Add** is greyed out and the form says to pick a lower level, since the card would be done at once. A card on the [Maxed](#maxed) record is greyed out too, at any level, and the form says so: remove it from Maxed first to add it again (a Gold card made ascendable comes back by pasting it with its stage). If another device takes the picked level off the rarity, the box goes back to Not owned.
- **Goal** (Epic and Rare gear, and characters whose rarity's **Track until** is the kard threshold): **F3 (Kards finish it)** or **Max**, for this card instead of its rarity's **Track until**. Max names the card's own top level (a Gold card's Max). At F3 or past it the form shows "Goal: Max (F10)" instead of the choice, since a card added there always goes on to its max. Realm Klash gear shows "Realm Klash gear (bought to F10 with Blood Rubies)" instead, since it's always bought to F10. To plan kards for a whole gear rarity, set its **Track until** to Max in Settings → Fusion rules.
- **Max** (Gold): **F10 (no ascension)**, **A5 (Stage I)** or **A10 (Stage II)**. Diamond has no Max, since it stops at F10.
- **Guest card:** shown only when the rarity has guests. It's unticked again after each add.
- **Source** (equipment): **From packs/store**, **Krypt gear** or **Tower gear**. Tower gear adds a **Tower** list, which files the card under that tower on [Tower gear](#tower-gear). It offers the towers your gear already names, A to Z (one tower spelled with different capitals, spaces or apostrophes (a phone’s curly ’ or a straight ') is offered once), and **Add a tower or fix its spelling…** for one you haven't named yet, which opens a box to type it (on a computer, stepping onto it with the arrow keys opens the box only when you press Enter). With no towers named yet, it's just that box, and emptying it leaves the card with no tower. Enter in the Tower list or its box adds the card, as Add does. A tower already named, typed there in a new spelling, is fixed on the cards naming it when you leave the box or press Enter, with Undo, as on a card; while you type, a note under the form says how many cards that will change. If you add the card before that Undo goes away (with Enter, or by tapping Add), the Undo takes it back out too, and the bar says so, newest first ("Added Frost Fan · Fixed the spelling on 1 other card: …"). Add saves the card with the tower as the list spells it then. Gold Kameos on the challenge list are tagged **Elder challenge** automatically.
- **Add:** clears Name, level and Guest, and keeps Rarity, Goal, Max, Source and Tower for the next card. Adding one card has no Undo of its own; delete it instead. While any Undo bar shows, though, that Undo would take the new card out too, so the card is added to it and the bar names it first ("Added Ice Fan · Kori Blade: tower set to …").

For Epic and Rare gear the form says it's "tracked only until F3. After that, your Fusion Up Kards can max it." With the level at F3 or past it, it says the card is tracked on to its max instead, and Add saves it with **Goal** Max. The same goes for any rarity whose **Track until** is the kard threshold, a Gold card going on to its own Max. At the card's max it says to pick a lower level, and **Add** is greyed out. The Goal stays Max if you later lower the level; change it in the card's Goal box.

### Paste a list…

Tap **Paste a list…** and paste one card per line.

```
Gold Kameo
Jade, Lizard
-----
Kori Blade - Epic - Lin Kuei Tower - F2
Man in Control - Epic - Krypt Gear - Unowned
```

- **Just a name** (`Jade, Lizard`) goes in as not owned, using the rarity picked in Add card.
- **A heading line** that's just a rarity's full name (`Gold Kameo`, `Diamond Kameo`, `Epic Equip`) switches the rarity for the plain names after it, so a list copied from notes with headings and `-----` underlines works as-is. A heading must be the full name: a bare `Epic` line becomes a card called "Epic".
- **Details** go after ` - ` (an en or em dash works too), in any order:
  - Rarity: `Epic`, `Rare`, `Gold` and so on. Kameo rarities need their full name.
  - Where it comes from: `Krypt Gear`, or a tower name like `Lin Kuei Tower`, which tags it as tower gear and remembers the tower. Only gear can have one: a character or Kameo line with a Krypt or tower source is refused.
  - Level: `F2`, `A3` (ascension), or `Unowned`, `Not owned`, `None` or `New` for not owned.
  - Copies waiting on Ascension Kards, for a Gold card at F10 or past it that ascends further: `waiting 3`. It can't be more than the copies left to the card's **Max** (give the stage too if the card isn't A10), and `waiting 0` clears it. A line that raises a listed card's level past F10 without a waiting part counts as ascending in the game, so it uses up that many of the card's waiting copies. A line with it brings a card back off the [Maxed](#maxed) record, for a card you entered at its cap while its last copies were still waiting, for example `Kenshi, Elder God - Gold - Stage I - A2 - waiting 3`. A line for a card below F10, or one that doesn't ascend, is listed as a problem.
  - Ascension stage, for Gold: `Stage I` sets **Max** to A5 and `Stage II` to A10. Use it when an update makes characters ascendable, for example `Kenshi, Elder God - Gold - Stage I`. A card already in the app keeps its level and gets the new Max. One already past the new Max is listed as a problem instead of being removed; one exactly at it is now maxed, so it's removed like any other, with Undo. A Gold card that isn't in the app was maxed and removed, so it comes back at the cap below the new stage (F10 for Stage I, A5 for Stage II), with 5 copies to go. If the same name is listed under another rarity of the same kind (a Kameo with the same name doesn't count), or under a rarity another device removed, the line is refused until you fix that card's rarity. Give a level, like `Unowned` for a character new in that update, to add it somewhere else.
- **Bullets and numbers** at the start of a line (`- `, `• `, `* `, `1. `, `1) `) are dropped, so a bulleted list from a notes app pastes with clean names.
- **Cards already in the app** get the new level and source instead of being added twice. They only match a card of the same rarity, and a pasted level can lower a card's level.
- Pasted cards are never guests, and pasted Gold cards get **Max** A10 unless the line gives a stage. Set both on the card afterwards where needed.

Under the box it shows what it will do: "New: …" by rarity, "updating N already listed", "skipping N already listed" for cards with nothing to change (a tower in other capitals, spacing or apostrophes is the same tower, and a pasted tower is saved as the Tower list on Cards spells it) or listed twice, and "skipping N already maxed" for cards on the [Maxed](#maxed) record, whatever level the line gives; add `Stage I` or `Stage II` to bring a Gold card back for a new stage, or a waiting count for one whose last copies are still waiting on Ascension Kards. A Stage part always means a new stage, so leave it out of a roster you paste again: a card already maxed at that stage would come back with copies to go (the paste's Undo puts it right). A new card pasted at its top level is maxed: it goes on the Maxed record with no day and leaves the list at once. To put right a level typed too high, use the paste's Undo (or take the card off the Maxed page with **✕**) and paste it again. A card already in your list that the paste raises to its top level is maxed that day, like a level tap. Lines it can't use are listed with the reason and left out: Common gear, a level past the max, a line with details but no rarity, a Krypt or tower source on a card that isn't gear, a stage on a rarity that doesn't ascend, a card already past its new stage's Max, a waiting count on a card that can't hold that many, a stage line with no level for a card listed under another rarity of the same kind (a Kameo with the same name doesn't count), or a part it doesn't recognise. The button reads **Add N, update M**. **Cancel** closes the box and keeps the text. Add clears and closes it, unless some lines couldn't be used (lines listed with a reason, lines under a rarity since removed, or a card another device added or updated just before the tap): then the text stays so you can fix those lines (the ones just added aren't offered again), and **Done** takes Cancel's place to clear the box. Undo takes the whole batch back out. A new card pasted at or past its kard threshold, while its rarity is tracked only that far, is tracked on to its max, as with Add card.

If another device changes your rarities while the box is open, or while text you cancelled waits in it, the list keeps the meaning it had when you typed it: lines under a rarity it removed (the one picked above, a heading or after " - ") are listed as skipped rather than added under another rarity, and a heading still matches a rarity it renamed. To file plain lines under another rarity instead, pick it in **Rarity** above (or add a heading line). A new list, opened with the box empty, uses the rarity the form shows.

### Search, filters and sort

- **Search** matches the text as typed, in order. (The pack editor's card picker is looser and matches words in any order.) Search and filters reset each time you open Cards.
- The rarity filter starts on **All rarities**. It also has **All characters** (Diamond and Gold), **All equipment** (Epic, Rare and Uncommon) and **All Kameos** (Diamond and Gold), as well as each single rarity.
- The source filter starts on **Any source**. It also has **Packs/store** (cards with no source), **Krypt gear**, **Tower gear** and **Elder challenge**.
- The owned filter starts on **Owned or not**. It also has **Not owned** (cards you have no copy of yet), **Owned**, **Needs copies** (cards with copies still to collect, whatever gives them: pick Gold in the rarity filter with it to find the Gold cards that still need copies) and **All copies waiting** (Gold cards with every copy they need waiting on Ascension Kards, so only an Ascension Kard helps). A card whose level you tap while it's on stays listed (so does one you use kards on, or whose **Waiting** count, **Ascend**, **Goal**, **Max** or **No kards** you change), even once it no longer matches (Not owned to F0, say), so you can tap it back. While it stays, the option you're on still counts it, as do the rarity and source counts, so they match the list; the other owned options count it where it now belongs. (Tower gear's filters work the other way: a piece kept there is dimmed, says why, and isn't counted.) Changing the filter or the search tidies the list.
- Each option in the rarity, source and owned filters shows in parentheses how many cards it would list, given the search and the other filters.
- **Sort:** rarity (the default), fusion level highest or lowest first, or name. Rarity order is the order in Settings. Gold ascension counts as above F10, so A3 sorts before F9; not-owned cards and Kameos count as lowest. When sorted by fusion, a card moves as you tap + or −. The choice is remembered on each device and isn't synced.

### A card on the list

- **Thumbnail:** the border is the rarity's color. Colored initials mean there's no art, or it didn't load.
- **Chips:**
  - The rarity.
  - **guest**.
  - **site says** a rarity, on a card where you chose **Keep mine** in the rarity check. Tap it to have the card checked again (with Undo); if MK Mobile Base still disagrees, it's listed with the rarity fixes again.
  - The source (krypt, tower or Elder challenge), plus the tower name for tower gear.
  - Challenge dates: "challenge on now, until …" or "challenge Sep 30 – Oct 7". No chip means the event schedule doesn't list that challenge right now.
  - **N to F3**, while the card is below F3 and its goal is higher.
  - **N to** the goal, orange when the goal is F3, grey otherwise. Kameos show **Not owned yet**.
  - **N waiting**, or **all copies waiting** in place of the "to" chip, on a Gold card with copies waiting on Ascension Kards (see **Waiting** below).
  - **kards give N**: shown once you have kards in the Wallet and the Kard plan gives some to this card.
- **− and +** move one level (one copy). + stops at the rarity's top level. On a Gold card with a copy waiting on Ascension Kards, + uses that copy, as **Ascend** does, with the same Undo. Reaching the goal deletes the card, with Undo. Other level changes have no Undo.
- **Use N kards** fuses the card one level with Fusion Up Kards, as you just did in the game: it takes N kards off the Wallet and raises the card, with Undo. It shows only when kards can do the card's next step: the card is at F3 or higher, below its goal, not Realm Klash gear or marked **No kards**, its rarity's **Track until** is Max (so it has a kard box), the Wallet has enough of that rarity's kards, and no copy is waiting on Ascension Kards. For a Gold ascension step, the Ascension Kards it also takes in the game aren't tracked.
- **Waiting** (Gold cards at F10 or past it that ascend further): − and + count the copies you have that wait on Ascension Kards, as the game shows them on the card, up to the copies left to the card's **Max**. They count as copies you have, so the chips and the plan stop asking for them, and **Use N kards** is hidden while one waits, since the game uses that copy instead. The chip says "N waiting", or "all copies waiting" once nothing more is needed: the card stays on your list until it's ascended. Each tap has Undo. A level or **Max** change keeps the count you set, counting only what the card can use meanwhile, so changing it back brings the copies back.
- **Ascend to A3** shows while a copy waits: tap it after you ascend the card in the game with an Ascension Kard. It uses one waiting copy and raises the card a level, with Undo. Reaching the card's **Max** removes it and puts it on [Maxed](#maxed), as any other card at its top level.
- **Tap the name** to rename the card. It saves as you type, with no Undo, except that an empty box isn't saved. Spaces at either end are trimmed when you finish, and if you leave the box empty, the card gets back the name it had when you tapped it. That also happens when you switch to Tower gear or another tab with the box still open, and a new name another device synced meanwhile is kept. While you rename it, the card stays listed even if the new name no longer matches the search. A card that has no name (from an older version or another device) shows **Unnamed**, which you can tap to name it. Renaming doesn't change an Elder challenge tag.
- **Goal**, **Max** and **Guest**, as in Add card.
- **No kards:** tick it for a card the game won't take Fusion Up Kards on, such as MK1 Noob Saibot (a Summon Pack and Tower of Khaos exclusive), with Undo. The Kard plan then gives it no kards, **Use N kards** and the "to F3" chip go away, and it's always worked toward its max. Where the card has a Goal box (gear, and characters whose rarity or own Goal is F3), it shows "Goal: Max (…), no kards" with the card's top level instead. Since packs are the only way to get its copies, every copy after the first counts as much as one to the kard threshold, so packs that drop it rank higher. It shows on characters, Epic and Rare gear, and Uncommon gear once its kards are on in Settings → Fusion rules, not on Kameos or Realm Klash gear, which never takes kards anyway. A box left ticked where it no longer applies (a rarity whose kards were turned off, say) still shows, so you can untick it. Unticking it keeps a card at F3 or above on **Goal** Max, so it isn't removed as done.
- **Source:** you can change a card's source on the card itself. Equipment has From packs/store, Krypt gear and Tower gear; Kameos have From packs/store and Elder challenge; characters have none. Tower gear also has the **Tower** list, the same as in Add card: pick a tower, with Undo, or **Add a tower or fix its spelling…** and type its name, which saves as you type, with no Undo. On a computer, stepping through the list with the arrow keys saves only the tower you stop on, when you leave the list, press Enter, switch to another page or tab, or switch away from MK Max, so one Undo goes back to the tower the card had (if a sync takes that tower out of the list first, nothing is saved). When a sync turns the list into the plain box or back while you are on it with the keyboard, you stay on it; after a tap you don't, so a phone keyboard doesn't pop up. **Add a tower or fix its spelling…** reached that way opens its box only on Enter. When you finish, spaces at either end are trimmed and runs of spaces inside become one, and Enter finishes it and goes back to the list. Leaving that box empty keeps the tower the card had, unless another device synced a different one meanwhile, which is kept. Switching to Tower gear, Maxed or another tab with the box still open finishes it the same way. So does switching to another app (a phone may close MK Max while it's away), but the box stays open with what you typed, and finishing it later saves any change; if you come back and the box isn't selected any more, it's finished as if you had left it. From then on a box that opened on a tower goes on from the name saved when you switched away: emptied, it keeps that name, and the Undo for a later change puts every card back to it. One that opened on no tower still leaves the card with none when you empty it. **No tower** takes the tower off the card, with Undo (it then goes under "Tower not named" on Tower gear). A tower no card names any more leaves the list. The card's source chip names its tower as the list spells it. To fix a tower's spelling (say "lin kuei tower"), pick **Add a tower or fix its spelling…** on any card naming it and type it as it should be. This fixes capitals, spaces and apostrophes; a name with different letters ("Lin Kuie Tower" typed as "Lin Kuei Tower") is a new tower, so pick it on each card that should have it (while you type, a line under the card's controls says how many other cards it will change): when you finish, every card naming that tower takes the new spelling, with Undo when that changes other cards. Picking it from the list leaves the spelling as it is. A save from before the Tower list, with one tower typed in different capitals, spaces or apostrophes, gets the spelling the list shows on every card naming it, once, when this version first opens it. Changing the source clears the tower name. A character or Kameo that an older pasted list tagged as Krypt or tower gear shows that source marked "not for this rarity", so you can set it back to From packs/store.
- **Image:** paste an image URL. Lookups never replace a working URL you pasted. If a pasted image stops loading while you're online, **Find images** may replace it; one that fails while your device is offline isn't counted, and coming back online tries every image again (a card stays counted until its image loads, which coming back online checks even for cards not on screen), except one MK Mobile Base or the wiki answered with an error, which the app keeps as it is for up to 90 days. A connection that is up but not working (Wi-Fi with no internet) still counts as online; failed images are also tried again when you come back to the app, at most every 5 minutes (sooner once an image loads again, after signing in to a Wi-Fi portal, say). When the art came from MK Mobile Base or the wiki, a link opens the page it came from. Clearing the box on a card MK Mobile Base has brings its art back.
- **Delete** (two taps) removes the card and takes it out of every drop list, with Undo. Unlike removal at the goal, it keeps a store item that only sold that card, which is left with no item: its editor opens with an empty item picker, so choose one before saving it.

With no cards, or none that match, the list says "No cards match."

### Find images and rarity fixes

You usually don't need it: cards MK Mobile Base has get their art by themselves. **Find images (N)** shows only while some card still needs art (none yet, an image that doesn't load, or older wiki art MK Mobile Base may have better art for), and looks it up on MK Mobile Base, then the MK Mobile wiki. It never replaces images you pasted unless they fail to load, including one pasted on another device while it looks (the message counts those as kept). What it changes has Undo, which also brings back a pasted link it replaced. "N not found online" means you'll need to paste a URL on those cards. A card MK Mobile Base lists but has no art for yet keeps the image it has (or one from the wiki) and gets the site's art by itself once the site adds it, so once MK Mobile Base's card list has loaded, Find images doesn't count it while it has an image to show. If the wiki can't be reached, the art MK Mobile Base had is still saved, and the message says how many cards weren't looked up on the wiki, so you can try again later. More in [How it works](how-it-works.md#card-images).

Cards also lists cards whose rarity MK Mobile Base gives differently, for example a Kameo added under the wrong tier, or Epic gear that's really Rare. The check runs each time you open Cards, and again while it's open when a pull to refresh or a return brings a changed card catalog (or the first one after it couldn't load), whether or not any card needs art. Each card has its own buttons: **Use the site's** switches that card to the site's rarity, and **Keep mine** keeps yours. With more than one card listed, **Use the site's for all** and **Keep mine for all** do the whole list at once. Both have Undo. A Kameo moved into Gold Kameo is tagged **Elder challenge** if it's on the challenge list (unless it already has a source), and one moved out of it loses that tag. A card you keep isn't listed again (on any synced device) unless MK Mobile Base later gives yet another rarity; instead it shows a **site says** chip, which you can tap to have it checked again. It only compares within the same kind, so a Kameo is never switched to a character rarity.

### Tower gear

Cards → Tower gear lists every card tagged as tower gear, grouped by the tower it drops from (the tower in the card's **Tower** list, or the tower name from a pasted list), with the towers listing the most gear first (under **Below kard threshold**, the most pieces below the threshold; a piece kept listed after a tap still counts here, so a tap doesn't move its tower). Each card shows how many copies it still needs, and you can change its level there. Maxed gear leaves the list like any other card.

- Gear tagged as tower gear with no tower name goes under "Tower not named", at the end. Pick the tower in the card's **Tower** list on Cards (or **Add a tower or fix its spelling…**) to file it, or paste it again with its rarity and tower, like `Kori Blade - Epic - Lin Kuei Tower`. The rarity has to be there (a line with details but no rarity is refused), and it only updates a card of that same rarity.
- Tower names are grouped ignoring capitals, extra spaces and the kind of apostrophe (a phone’s curly ’ or a straight '), so "Lin kuei  tower" and "Lin Kuei Tower" are one tower, spelled as the Tower list on Cards spells it.
- "N left" counts cards, not copies.
- Epic and Rare gear count copies only to F3, unless their goal is Max or they're marked **No kards**.
- The filter at the top starts on **All tower gear**. **Below kard threshold** lists only gear that still needs copies before Fusion Up Kards can take over (below F3), which is what's worth farming towers for; each tower then says how many of its pieces are below the threshold, and each piece tracked past F3 leads with its copies to F3 ("1 copy to F3 · 8 copies to F10"). Gear marked **No kards**, Realm Klash gear and a rarity with no kards (Uncommon, by default) have no threshold, so they aren't listed there. A piece you raise to the threshold stays listed until you change the filter, so you can tap it back, though the counts no longer count it; it's dimmed and says **At the kard threshold now** (or **Past the kard threshold now** if you raise it further, or **No kard threshold now** if it's since been marked **No kards**). Gear tracked only to F3 is done there instead, so it leaves the list with an Undo. **Not owned** lists only gear you don't have yet (no level), with each tower saying how many of its pieces you don't own; a piece you raise to F0 stays listed until you change the filter in the same way, dimmed and saying **Owned now**.
- There's no delete, goal or source control here; use the card on Cards.

### Maxed

Cards → Maxed keeps a record of the cards you've maxed, and how much of the game that is.

- **What counts as maxed:** a card that leaves your list at its top level: F10 for Diamond and gear, a Gold card's own cap (F10, A5 or A10), and owning one for a Kameo. It's added when that happens, with the day ("maxed Oct 18"). A new card pasted with [Paste a list](#paste-a-list) already at its top level goes on with no day, since when it was maxed isn't known. A card the app stops tracking at F3 (its rarity's **Track until** at the kard threshold, as Rare and Epic gear are by default) isn't maxed yet, so it isn't added; add it with **Paste maxed cards…** once you've finished it in the game, or set that rarity's **Track until** to Max so the app tracks it to the end. A card you **Delete** isn't added either.
- **Completion** at the top compares the record with every card MK Mobile Base lists: overall, and for each rarity ("12 of 74", with the percentage rounded down, so 100% means every card). A bar under each figure shows the same share at a glance, in the rarity's color (red to gold for the overall one, and for a rarity whose saved color isn't a six-digit hex color like the Settings color picker saves, such as one from a hand-edited backup); it fills completely only once every card is maxed, and any maxed card shows at least a dot. It matches names the way card art does. A maxed card MK Mobile Base doesn't list under that rarity yet isn't counted, and the page names it. Completion shows once MK Mobile Base's card list has loaded; if it doesn't load, the page says so, with **Try again**.
- **Paste maxed cards…** adds cards you maxed before the record existed, in the same format as [Paste a list](#paste-a-list): plain names go under the rarity picked in the box, a line that's just a rarity's name switches it, or add the rarity after a name. No level is needed and none is saved, though a line with a level the rarity doesn't have is skipped. Lines for cards still in your card list are skipped (they aren't maxed yet), and so are cards already on the record. If every rarity has been removed, plain names have no rarity to go under, so they're skipped until you add one in Settings. **Add N** adds them, with Undo. **Cancel** closes the box and keeps the text. Add clears and closes it, unless some lines couldn't be added (skipped with a reason, or made unusable by another device just before the tap): then the lines it added go, as do lines for cards already on the record or still in your list (and a second copy of any of those lines), and the rest stay, headings included, so you can fix them. The same line under another heading is another card, so it stays unless that card was added too.
- **Search** above the record finds maxed cards by name.
- **✕** beside a card (two taps) takes it off the record, with Undo.
- **A card that comes back:** the only way back is the game's: when an update makes a Gold card ascendable, paste it with its stage (`Kenshi, Elder God - Gold - Stage I`) and it comes off the record with copies to go again. It goes back on when it's maxed. A Gold card you entered at its cap while its last copies were still waiting on Ascension Kards comes back the same way, pasted with its real level and a waiting count (`Kenshi, Elder God - Gold - Stage I - A2 - waiting 3`), since the game doesn't count it as maxed until it's ascended. Otherwise a card on the record isn't added again: Add card and the pack editor say so, and Paste a list skips the line, so re-pasting your roster or typing a pack's whole drop table leaves the record as it is. To add one anyway (one recorded by mistake, say), take it off here first with **✕**.
- **Removing a rarity** in Settings also removes its cards from the record, so its **Remove** takes two taps then and says how many.
- **Renaming a card** in your list to the name of a card on the record leaves both; take the record entry off with **✕** if it was a mistake.

The view says tower gear "isn't part of the plan", because it's farmed. It's planned for only when a pack you've entered drops it.

## Packs tab

### The list

Packs are split into three sections:

- **Available now**.
- **Coming up**: packs whose start date is still ahead.
- **Expired (N)**: folded; tap it to see them.

Expired packs are left out of the plan and Pack ranking. They stay until you clear them: **Clear expired** (two taps, with Undo) deletes them all, except Blood Ruby store items for Realm Klash gear you're still maxing, since next season's **Rerun** copies them. Only the latest run of each item stays (Rerun finds it by name), and it clears once the piece is maxed. Each kept item says so on its card. If you delete one anyway, next season's item comes in without its drop, so pick the piece and tick **Store item** again. When only kept items are left, Clear expired hides. The Undo label counts the packs it actually removed. When the shop has a pack again that you still have under Expired, **In the shop** suggests it with **Rerun** instead of **Add**.

- **Sort** shows once you have 2 packs: **Ending soonest** (the default) or **Currency**, which groups each section's packs under a heading per currency, in the order they're listed in Settings. Sort choices are remembered on each device and aren't synced.
- **Summary line**, for example "400 Souls · 3 cards per buy · bought 2/5" for a random pack, or "300 Blood Rubies · store item · bought 0/2" for a store item. 2/5 means 2 bought of a 5-purchase limit.
- **Timing chip**, the same one as on the Plan: blue "starts in …", gold "… left" (red under 24 hours), or grey "permanent" or "expired". Countdowns update every minute.
- **Drop pills** show each card's chance per roll, in name order, whatever order you entered them in. "(deleted card)" means the card is gone from Cards. "No drops entered yet." means the pack has no odds. A Kasket shows a line saying how many cards share its odds, and its pills list that pool (see [Kaskets](#kaskets)).
- **Long drop lists:** a pack with more than 12 cards in its drop list shows the first 8 by name and a **+N more** pill. Tap it to see the rest, and **Show fewer** to fold it again. Lists start folded each time you open Packs.

With no packs, the tab says "No packs yet."

### Logging a purchase

On Packs, tap **I bought one**. This deducts the cost, and a store item also adds its copy to its card. For random packs, tap + on each card you pulled. **−1** removes one purchase and refunds its cost, so it puts the balance back exactly as it was. To find a pack quickly, tap it in the Plan (under **What to buy** or **Pack ranking**); Packs opens scrolled to it, with it highlighted.

- The buttons show only on **Available now** packs.
- **I bought one** is greyed out once the purchase limit is reached, and on a store item whose Gold card already holds every copy it can, waiting on Ascension Kards (the buy would add nothing).
- **I bought one** works even when your balance is lower than the cost, since the balance you typed may be out of date. The balance then goes below 0 until you type in the real one.
- **−1** on a store item also takes a copy off its card.
- **A copy of a Gold card at F10 or past it** that ascends further goes into its **Waiting** count, not its level, since the game holds it until an Ascension Kard ascends it. That's the same for a store item and for + in **What did you pull?** (where the row says how many wait). Once the card has every copy it can use, + is greyed out. − takes back a waiting copy before a level.
- After buying a random pack, **What did you pull?** opens: "Tap + for each copy you got." The pack's cards are listed in name order. Cards you don't track can be ignored. Cards with all copies waiting on Ascension Kards aren't listed, since + can't add to them; a line under the list says how many were left out. A card that a + here fills stays listed until the step closes (buying the pack again doesn't close it), so − can take the copy back. **Done** closes it, and so does **−1**.
- After buying a Kasket, **What did you pull?** shows a search box instead of a list, since a Kasket gives one card: type part of the card's name, pick it, then tap +. It finds any card of the Kasket's rarity, listing the ones it can give right now first (each group in name order), so a card the app didn't expect (after a game update, say) can still be logged here.

### Entering a pack from its info screen

Tap **+ Add pack** (or **Edit** on a pack).

- **Name:** use the in-game name, so **In the shop** recognises it.
- **Store item:** tick it for one guaranteed copy per purchase (for example the Realm Klash store). It keeps only the first drop, at 100%, and hides **Cards per purchase**. Unticking it leaves that 100% drop for you to fix. A Blood Ruby store item for one of the 10 Realm Klash pieces puts it in the Blood Ruby gear order, bought before anything else.
- **Kasket:** tick it for a Kasket, then pick its **Kasket rarity** (characters or gear; Kameos aren't offered). The rarity is filled in for the four shop Kaskets' names. A Kasket has no drop chances or **Cards per purchase** (it's always 1): the editor shows its pool instead. Any drop chances you'd typed stay while the editor is open, so unticking brings them back, but saving a Kasket clears them. Ticking it unticks **Store item**, and the other way round. See [Kaskets](#kaskets).
- **Currency:** from Settings. Choosing Blood Rubies shows the season checkbox.
- **Cost:** the price of one purchase. It must be more than 0.
- **Cards per purchase:** how many cards one buy gives. Each card is one roll, so a wrong number scales the pack's value directly.
- **Purchase limit:** blank means unlimited. Copy the in-game limit; the plan never plans past it.
- **Already bought:** for purchases made before you added the pack. Changing it doesn't touch balances or cards. A purchase logged while the editor is open, on this device or another one, is kept when you save, unless you changed this box.
- **Starts (blank = now):** a start date still ahead puts the pack under **Coming up**. The plan can save for it, but you can't log a purchase until it starts.
- **Ends (blank = permanent):** an end date makes it a limited-time pack, which gets the urgency boost (1.25× by default), a countdown and the ending-soon badge.
- **Leaves when the Realm Klash season ends** and **Season ends** (Blood Rubies only): see [Realm Klash seasons](#realm-klash-season-box). When you add a Blood Ruby item or pack, the checkbox is ticked for everything except gear, and except a permanent Blood Ruby pack added from **In the shop** (one the schedule gives no end date, like the Kameo summon packs). A seasonal pack saved before any season date is entered stays permanent. A pack from a season that has already ended shows the normal **Ends** field. While the event schedule sets the season end, the editor shows that date and it can't be changed. An item that starts after the current season ends, like next season's character entered early, leaves when the season it starts in ends, and the editor shows that date under the field. That's the schedule's date once it lists the whole season, and otherwise 2 weeks after the changeover: the schedule shows only the next week, so a season starting next week looks one week long until its second week is listed. It keeps to that season when the current season's end changes: correcting the timer, **Ended early** or a schedule extension moves it with the changeover, so it ends 2 weeks after the new one, and an item that starts right as the season changes over starts at the new changeover.
- **Drop chances:** type the chance per card, per roll, as a percent. List only cards you track; the rest of the pool doesn't matter. **Total listed** turns red over 100%, which usually means a typo or a group rate typed on every card (use an even pool for those). It doesn't stop you saving.
- **Item** (store items): one card picker, with no %.

**Choosing a card for a drop:** type part of the name and pick from the list. Every word has to be in the name, in any order (`man sky` finds Man in the Sky). Results are in name order, whatever their rarity. Each result shows its rarity and level ("new" means not owned), and cards already in the pack are left out. Up to 40 results show.

**Even pools:** for odds like "9% for one random Rare tower item", tap **+ Even pool…**, tick the cards you want (listed in name order), and enter the 9% and how many items the whole pool has (every item, the ticked ones included; nothing is added to or taken off that count). Each ticked card gets 9% ÷ that number. If you leave the pool size blank, it divides by the number of cards you ticked, so leave it blank only when the ticked cards are the whole pool. If you enter fewer items than you ticked, it uses the number ticked. Ticks stay when you switch the rarity list, so a pool can mix rarities. A card that's already listed, like one with its own 1.5% line, gets its pool share added to that chance, and the editor shows the before and after first.

**Adding a card from the editor:** under "Card not in your list yet? Add it here:", **Add card** adds a card to Cards straight away, even if you then cancel the pack. It joins the drops at 0%, so type its real chance (in a store item it becomes the item). It only asks for name, rarity and level, so set **Goal**, **Max**, **Guest** and **Source** on the card in Cards afterwards. Realm Klash gear is kept at any level below F10, since it's always tracked to F10. A card added at or past its rarity's kard threshold, while **Track until** is that threshold, is tracked on to its max, as in Cards. A level that is already the card's goal (any card at its top level, or an owned Kameo) would be done at once, so **Add card** is greyed out and says to pick a lower level.

**What stops Save pack:** the editor lists what's missing:

- "Give the pack a name."
- "Cost must be more than 0."
- "Cards per purchase must be at least 1."
- "Choose the Kasket's rarity." (also when its rarity has since been removed)
- "Every drop row needs a card." (for a store item, "Choose the item being sold.")
- "The end time must be after the start time."

If another device removes the pack while you're editing it (or clears a store item once its card is done), **Save pack** is greyed out and the editor says it has since been removed, so saving doesn't bring it back. A drop whose card another device deleted (or maxed and removed) meanwhile shows with no card, and the editor asks you to remove it ("Every drop row needs a card.") before saving. A store item whose card another device deletes meanwhile would sell nothing: the editor says so and **Save pack** is greyed out until you choose another item.

### Kaskets

The shop's Kaskets (Kollector's Diamond Kasket, Kollector's Gold Kasket, Event Epic Equipment Kasket and Event Rare Equipment Kasket) give one random card per purchase from one rarity. The app works out their odds from your cards every time, so unlocking a card changes them with nothing to edit.

- **The pool** is that rarity's cards you don't own, guests and tower or Krypt gear included. Realm Klash gear is never in it: it's only sold for Blood Rubies. Each gets an even share: with 12 in the pool, 1 in 12.
- **The newest cards** from the latest game update are left out. The list is kept in the app and changes with each update.
- **Once you own them all**, a Kasket gives a card you haven't maxed, Gold cards still ascending included. The game goes by level here: a Gold card with every copy it needs waiting on Ascension Kards is still in the pool, but a pull of it is wasted, so the app counts it in the odds and values it at nothing. Keep each card's **Waiting** count right and the odds match the game's. That's only valued for rarities tracked to max: Epic and Rare gear stop at F3 here (pieces levelled up to F3 are removed), so the app can't see most of what such a Kasket would give, and values it at 0, even with some pieces kept at Max. Set the rarity's **Track until** to Max in Settings and it's valued again.
- **The line under the name** says which it is: "New card: 1 in 12 of the Diamond characters you don't own" (or "the only Diamond character you don't own"), "You own them all: 1 in 40 of your Diamond characters you haven't maxed" (with "(9 still need copies)" when the rest have every copy waiting on Ascension Kards, or "(all have every copy waiting on Ascension Kards)" when none need copies), "You own every Epic gear piece it gives, so this isn't valued", or "Nothing left in this Kasket that MK Max tracks". A Kasket whose rarity was removed says so and isn't valued.
- **The plan** counts a card as unlocked once it expects you to have pulled one. So with 10 cards in the pool, the 11th Kasket it plans gives a card you haven't maxed, as in the game.
- **Kaskets you entered by hand** under one of the four shop names (that's not a store item) became Kaskets once, when this version of the app first loaded, whatever odds or cards per purchase they had, as long as your save still had that rarity. One saved under another name keeps its odds: tick **Kasket** in its editor.

### Edit, Rerun, Delete

- **Edit** opens the pack in the editor.
- **Rerun** works on any pack. It opens a copy with the same name, purchases at 0 and dates cleared, and keeps the original. Tap Rerun on a seasonal item that comes back to add it to the new season.
- **Delete** needs two taps and has Undo.

### In the shop

**In the shop** lists packs from MK Mobile Base's event schedule that are on sale or coming up and aren't in the app yet. It hides itself when there's nothing to suggest. Its note says which day's schedule it's from.

- **Add** opens the pack editor with the name, currency, cost, purchase limit and dates filled in, in your local time. You enter the drop rates, except for Kaskets, which need none.
- **Rerun** shows instead of Add when you still have an earlier run of the pack under Expired. It fills in the same as Add, and also copies that run's name, drop rates, cards per purchase and store item setting. A Kasket keeps only the name, and a Kasket you ticked by hand stays one, of the rarity you picked. A pack you unticked as a Kasket stays unticked and keeps its odds. A pack that expired only after the shop's run began (a season you ended early, say) is the same run, so it isn't suggested.
- **Cards per purchase always comes in as 1**, so fix it for packs that give several cards.
- A pack the schedule has no price for comes in at cost 0, which you'll need to fix before saving.
- **Not needed** hides a pack for good, and the hidden list syncs. The 8-second Undo is the only way to bring it back.
- Suggestions match by name, so renaming a pack you added can bring its suggestion back.

More in [How it works](how-it-works.md#event-schedule).

### Realm Klash season box

The box at the top of Packs shows when the current Realm Klash season ends. It appears once there's a season date, the schedule covers the current season, or you have any Blood Ruby pack.

Realm Klash seasons last 2 weeks. Each season the Blood Ruby store swaps its characters, Kameos and Kameo packs, but the Realm Klash gear stays.

- **When MK Mobile Base's event schedule covers the current season**, its end date is used instead of your date and the 2-week guess, and seasonal items move to it by themselves. This includes a season the schedule extends by a week or more after its old end has passed: items still ending on one of that season's earlier week ends move from there to the new end, and an item that went on sale at one of those week ends keeps its start. The box then shows that date, and which day's schedule it's from, and can't be edited. With sync on, the move waits until the app has tried to sync after opening, since another device may have made it already.
- **Otherwise**, enter the season's end from the in-game timer once. After that the app assumes each new season ends 2 weeks after the last one, so seasonal items get that end date, count as limited-time in the planner, and show up as expired when the season is over.
- **If the timer turns out to be different**, change the date here and every item from that season moves with it. The new date applies when you leave the box, press Enter or leave Packs, with Undo. You can also change it on any seasonal item, where it applies when you save the pack, with Undo. Saving moves the season only if you changed that date.
- **Seasons sometimes end early**, for example a short in-between season while an app update is delayed. When that happens, tap **Ended early** (two taps, with Undo): that season's items expire now, and the next season is assumed to end 2 weeks later until you enter its real end date.
- "N seasonal items leave then" counts the seasonal packs ending on that date.

## Reading the Plan

### Wallet

- Balances are edited only here. Clearing a box saves 0, and changes have no Undo.
- A balance below 0 means you logged a purchase it didn't cover. The plan counts it as 0; type in your real balance.
- Purchases you log come off the balance automatically. Income doesn't, so update your balances after playing.
- Kard boxes:
  - Diamond and Gold always show.
  - Epic and Rare show once their **Track until** is Max in Settings → Fusion rules. By default gear stops at F3 and you finish it with kards in the game yourself. A card's own **Goal** of Max doesn't add the box. Kards left in a box when you switch that rarity's **Track until** back to F3 stay saved but aren't planned or offered.
  - Uncommon shows once you turn its kards on in Settings → Fusion rules. Kameos have no kards.
  - After fusing with kards in the game, tap **Use N kards** on the card (or **Use** in the Fusion Up Kard plan) to take them off here and raise the card. Kards you use some other way, lower the count here yourself.

### What to buy

Each currency with something worth buying gets its own part, headed "spend X of Y · Z left": what the plan spends (including Save for rows), your balance, and what's left.

- **Buy N×** is a pack to buy now. **Save for N×** is a pack that hasn't started yet: hold the currency for it. Save for rows have no **Bought one**.
- **Buy first** marks one highlighted row per currency: the pack on sale now that the plan picks before the others, so start there. It can be anywhere in the list, since the list goes by end date. For Blood Rubies it's the gear the plan is maxing first. It's worked out again after every purchase you log, so it can move to another pack.
- "value v" adds up the N buys, each worth a bit less than the one before, since every buy brings your cards closer to their goals.
- Gear comes first, then packs by end date, with permanent packs last.
- N never goes past the purchases left.
- Free, expired and worthless packs are never listed. Weaker packs aren't either while the plan holds your currency for a better one (see [Next best and Next](#next-best-and-next)).

**Buying from the Plan:** each Buy row has **Bought one**. A store item is logged right there (cost deducted, copy added to its card). A random pack is logged too, then Packs opens at that pack with **What did you pull?** showing. If the purchase maxes a card, the Undo bar adds "· … is maxed and removed".

**How it chooses:** currencies are planned in the order listed in Settings, so a currency lower in the list sees cards the others already cover as worth less. The order is Souls, Blood Rubies, Dragon Krystals, with any currency you add at the end, and it can't be changed. The rest is in [How it works](how-it-works.md#scoring).

The note at the bottom repeats the basics: tap a pack to jump to it, Buy first marks the best pack to buy now, Blood Ruby gear comes first, limited-time packs are listed soonest-ending first, and Save for means hold the currency.

### Next best and Next

- **Next best** is the pack to save for: the one the plan would buy next if you had more of that currency after its other buys. It can be a pack that hasn't started. "You need N more" is counted from what's left after the plan's buys.
- **Holding your currency:** when the Next best pack is better value than anything you can afford, the plan leaves the weaker packs out and says "Hold your Souls for it". They come back once you've bought it and nothing better is left to save for, or when it ends or runs out of purchases. If your daily income can't cover it before it ends, the plan holds nothing back for it. With no daily income set, the plan can't tell, so it holds until the pack ends.
- **Next** (Blood Rubies) is the next Realm Klash gear copy you can't afford yet. "Packs wait until the gear is maxed": no other Blood Ruby pack is planned until you can buy it.
- **When you can afford it:** in Settings → Currencies, the number next to each currency is roughly how much you get a day (Blood Rubies start at 65). With it, a **Next** or **Next best** hint says about how many days until you can afford that pack and on what date. "It ends before then." warns that the pack ends first. Leave the number empty for currencies with no steady income.

### Gear summary

With a daily Blood Ruby income set, the Blood Rubies part of **What to buy** says when all the Realm Klash gear will be maxed (for example "around Feb 6, 2027", or **now**). Without a daily income it shows how many rubies the gear takes in all and asks you to set one. Settings → Blood Ruby gear order sets the order and shows each piece's own date. Both go away once the gear is maxed. A Realm Klash piece you're still maxing whose store item isn't on sale gets no kards and no rubies, so Settings → Blood Ruby gear order lists it as "Not on sale now" until you add its store item again from In the shop. What to buy says so too while Blood Rubies have something to buy. See [How it works](how-it-works.md#scoring).

### When What to buy is empty

"No worthwhile purchases…" means no pack in any currency, affordable or not, adds value. A currency with nothing to buy is just left out of What to buy. See [When something looks wrong](#when-something-looks-wrong).

### Fusion Up Kard plan

Hidden while every kard count is 0.

- Each rarity shows its kards, "uses U, L left over", and rows like "F3 → **F6** (6 kards)".
- Only cards at F3 or higher, below their goal, and not Realm Klash gear or marked **No kards** get kards. A Gold card's kards start after its copies waiting on Ascension Kards, so one whose waiting copies take it to its goal gets none.
- Characters get kards on their cheapest steps first. Gear gets them one piece at a time, all the way to its goal (F10), since its special effect only comes at F10: the piece needing fewest kards first, then the higher level, then alphabetical. Kards that can't finish the next piece wait for it.
- "Next: Dragon Mask needs 36 kards to reach F10, 3 more than you have left." under the gear rows names the next piece and how many more kards finish it.
- "No … card at F3 or higher yet, so these kards wait." means no card can take kards yet. When Realm Klash gear, a card marked **No kards**, or a card with every copy it needs waiting on Ascension Kards, of that rarity is at F3 or higher, it reads "No … card at F3 or higher that kards can go to yet" and adds which of them gets none.
- "Not enough kards for any step yet: the cheapest next step costs N." means a card can take kards, but even its cheapest next step costs more kards than you have.
- "Not enough kards to finish a piece yet: … needs N to reach F10, M more than you have." is the gear version: you don't have enough to finish even the piece needing fewest kards, so none are spent.
- "… can't reach F10 with kards: a step on the way has no kard cost in Settings → Fusion rules." means a gear step's kard cost is 0 or missing, so kards can never finish that piece. Enter the cost in Settings → Fusion rules.
- **Use N** on a row fuses that card one level with kards from the Wallet, with Undo, the same as **Use N kards** on Cards. Tap it once per level you fuse in the game; the plan updates after each.
- The plan counts the copies kards would cover as worth less, so it buys packs for the rest. For gear that's only the pieces it finishes.

How kards are shared out is in [How it works](how-it-works.md#scoring).

### Elder challenges

Shows when MK Mobile Base's schedule lists a current or upcoming Elder challenge for a challenge Kameo you still need. The chip is red "on now, until …" or gold "start – end". The card's name has to match the challenge character. Play the challenge instead of buying packs for that Kameo.

### Priority targets

The 10 cards whose next copy is worth most.

- Each row shows guest and source chips, the level, "N to" the goal, "N to F3", and "not in any current pack" when no available or upcoming pack drops it.
- The chip on the right says which kind of copy comes next: **Unlock**, **To Kard threshold**, **Packs only (no kards)** (a card marked **No kards**), **Fusion** or **Kards cover it**.
- Krypt gear, tower gear and challenge Kameos that no current pack drops are left out. A Kasket counts as dropping every card in its pool, so tower or Krypt gear you don't own shows up while an Epic or Rare Kasket can give it.

### Pack ranking

Each currency lists its best 3 packs. **Show N more** lists the rest, and **Show fewer** goes back to the top 3. The full lists fold again when you reopen the Plan.

- The percentage is efficiency: value per cost, where 100% is the best pack in that currency.
- "value per buy" uses your cards as they are now.
- Up to 3 cards are listed under each pack, as "card: p per buy · about b buys per copy". The chance is of at least one copy per buy, and buys per copy is an average, not a guarantee. A chance just short of certain shows as 99%, and a tiny one as <0.1%. When every buy gives exactly one copy of a card, like a store item, it just says "card: every buy". A pack that gives several copies a buy keeps its average, and a Kasket of new cards never says it, since it gives each card only once. A Kasket that still has cards you don't own says "yours within n buys" instead, or just "card: yours next buy" for the last one: it never gives the same card twice, so each of its n cards comes within n buys. It only says so when its purchase limit leaves at least n buys.
- Upcoming packs, sold-out packs and free packs still appear. "Nothing you still need." at 0% often means no drop rates were entered.

**Why it differs from What to buy:** the ranking has no urgency boost, doesn't count repeat buys as worth less, and ignores purchase limits and your balance. So a pack at the top here may not be planned.

**What a value means:** values have no unit; bigger is better within a currency. As a rough guide, at the default weights one ordinary copy of a card is worth about 1 to 1.5, and more for a guest card, a first copy, a copy that gets a card to F3, or any copy of a card marked **No kards**. The formula is in [How it works](how-it-works.md#scoring).

## Klash tab

Plans your Realm Klash Tower defence. Turn it on in Settings → **Klash Tower**; it's off until you do.

### The season pool

Each Realm Klash season deals you a pool of cards for the tower (Gold and Diamond characters and Kameos, Rare and Epic gear). Tick them under **Season pool**: the cards are grouped by kind and rarity, each with its card art (your card's art if it's in your card list, as on Cards, else MK Mobile Base's, which also stands in if yours doesn't load), and each group says how many you've ticked. The search box matches words in any order and opens every group with a match, so you can tick a card straight from the results; **✕** clears it, folds the groups the search opened and leaves groups you opened yourself open. Below 1024 pixels wide (phones, and tablets held upright) the pool sits above the floors, so the search is always at the top; on wider screens it's the right-hand column. The pool's card art isn't kept for offline use (offline it may show initials), so it never crowds out your Cards art, which is. A card MK Mobile Base has no tower data for yet is marked **no data**: you can still tick it, but a character or Kameo then counts by its rarity alone, and gear with no known slot is never placed. **Clear pool** (two taps) clears the pool and pins, with Undo.

The pool belongs to the season you last ticked or unticked a card in (or, if no season end was known then, the first one the app learns). When MK Mobile Base's schedule shows a new season has started, the pool and pins are cleared by themselves, with Undo while the bar shows; Undo keeps them as this season's pool, so they aren't cleared again. A season the game stretches, or a season end you corrected, keeps the pool. With no schedule for today, nothing is cleared.

### The floors

Once the pool has cards, the 5 floors fill themselves, floor 5 at the top. Each floor says what the game allows there (for example "Gold F10 or Diamond F9 · Rare F10 and Epic F9 gear · Gold Kameo") and lists its 3 characters, each with its card art and gear (a Diamond's extra piece starts with +), then its Kameo and the main reasons for the pick. The strongest team goes on floor 5, then floor 4 and down, and each card is used once. A floor that's short says what it needs ("Needs 1 more Diamond character"). How the picks are made is in [How it works](how-it-works.md#klash-tower).

**Pin to…** on a character or Kameo keeps it on the floor you pick; the floors refill around it. Only floors its rarity may go on are offered, a floor already holding 3 pinned characters (or a pinned Kameo) is marked full, and a floor where the same version is pinned as a character or Kameo isn't offered (the game won't put both on one floor). Unticking a pinned card drops its pin. A ticked card that's no longer in MK Mobile Base's card list is listed at the top, above the pool and floors, with **Remove it** (**Remove them** for more than one). Gear MK Mobile Base gives no slot for is listed under the floors as not placed. Cards left over once every floor is full are listed under the floors.

The tab needs MK Mobile Base's card list. After one visit online it's kept for offline use; with no copy at all the tab says it can't load card data, with **Try again**.

## Settings

Settings has, in order: **Sync between devices**, **Fusion rules**, **Currencies**, **Blood Ruby gear order** (only while Realm Klash gear is left to max), **Klash Tower**, **Priority weights**, **Data**, and the version. Most edits here have no Undo.

### Sync between devices

Sync keeps your devices on the same data through a secret gist on your GitHub account, so you need a GitHub account.

- **Connecting:** go to Settings → Sync between devices and paste a classic GitHub token that has only the `gist` scope ([create one](https://github.com/settings/tokens/new?scopes=gist&description=MK%20Max%20sync); the link pre-fills it). A classic token starts with `ghp_`. Do this once on each device. Your data is saved as `mkmax-data.json` in a secret gist named "MK Max sync data".
- **The first time:** if there's no gist yet, it creates one with this device's data. If there is one, a device you haven't entered anything on yet simply downloads it. A device with changes of its own (cards, packs, balances or settings) asks which copy to keep, and the copy you don't pick is replaced. So connect a new device before entering anything on it.
- **When it syncs:** it uploads a moment after each change and downloads when the app opens or comes back to the foreground. It also checks every 2 minutes and when the device comes back online.
- **If another device changed it first:** a tap that a sync has made pointless saves nothing and shows no Undo, for example deleting a pack the other device already deleted, or a level, fuse or season change it already made. Edits go to the row you tapped, even if it has moved, and a rarity never loses its last fusion level this way. No card is saved or moved under a rarity the other device removed: Add card and a pack's **Card not in your list yet?** switch to your first rarity (see [Add card](#add-card)), and [Paste a list…](#paste-a-list) lists those lines as skipped. An image pasted on the other device while art was being looked up is kept.
- **If both devices changed data** since they last synced, the app asks which copy to keep. It doesn't ask when both made the same change, like each moving the Realm Klash season end from the event schedule. The prompt shows each copy's card count and when it changed. Nothing is merged, and sync waits until you choose. Rarely, both copies are this device's own: an upload GitHub saved but whose answer never came (on a slow connection it gives up after 30 seconds), then a change made before the next sync, or a Connect that another tab running a newer version stopped just after it made the gist. Keep mine then.
- **Device clocks:** a change always counts as newer than the last data this device synced, even if its clock is behind the other device's, so it still uploads.
- **Errors:** "GitHub rejected the token…" means the token is wrong or has expired; make a new one. "GitHub error 404" or "403" usually means the token is missing the gist scope. "GitHub error … downloading the synced data" means a big synced file, which comes by a second download, didn't arrive; the next sync tries again. A message about "an old version of MK Max" means another device is running an old build: close MK Max on your other devices and open it again. When the device that ran the old build updates, it downloads the synced data over its own (the old build raised every level on it too), and never uploads its own over the synced copy. If the synced copy is from the old build as well, it says "this device's data was saved by an old version of MK Max" and waits: open MK Max on a device that was already up to date, and once that device uploads its copy, this one downloads it. If there's no synced copy at all (your GitHub account has no MK Max gist, or the gist has no data in it), it says there's "no synced copy to download in its place", uploads nothing, and doesn't make a new gist when you connect: turn on sync on a device that was already up to date, or restore a backup with **Import backup**. Changes made on it meanwhile aren't kept, unless you replace its data with **Import backup**, **Load sample data** or **Erase everything**, which it then uploads as usual. A message that "another device synced data from a newer version of MK Max" means this device is the one running an old build: it neither downloads nor uploads until it's updated, so nothing gets saved back in the older format. It looks for the update itself; to update, tap **Reload** when MK Max says a new version is ready, or close MK Max and open it again. If you change anything on this device meanwhile, it asks which copy to keep once it's updated. A message that this version "can't read the data in your gist" means the same: this device leaves the gist alone, and doesn't ask which copy to keep, until an update can read it. A message that "the data saved in this browser is from a newer version of MK Max" is different: this device's own data is newer than this version, so changes here aren't kept at all and sync is paused until the update (see [Where your data lives](#where-your-data-lives)).
- **Sync now** syncs straight away.
- **Disconnect this device** (two taps) forgets the token on this device only. Your data and the gist stay, and other devices stay connected.
- **Token storage:** the token is kept in this browser on each device. It's never part of the synced data or of exported backups.

### Fusion rules

One box per rarity. Kameo rarities, including the built-in Diamond Kameo and Gold Kameo, show only **Name**, **Kind**, **Has guest cards**, **Color**, the **↑** and **↓** arrows and **Remove**, since a Kameo has no fusion steps. The others have:

- **Name:** renaming changes the label. **Paste a list…** uses the new name for headings and details.
- **Fusion Up Kards usable from:** the level where kards start. **No kards for this rarity** hides the kard costs. With no kards there's no threshold to stop at, so a rarity set to track until the kard threshold switches to **Max**, with Undo. Picking a level again leaves it on Max. An older save that still tracks to the kard threshold with no kards switches to Max once, when it loads. Uncommon gear has no kards unless you pick a level here and fill in its **Fusion Up Kards per step**, which start at 0.
- **Track until:** **Max**, or **Kard threshold** (F3). Switching to the threshold removes cards already at F3 or above, with a brief Undo, except ones with a **Goal** of Max of their own (such as cards added at F3 or above while the rarity tracked to the threshold) and ones marked **No kards**.
- **Highest fusion:** the last F level; levels past it are ascension (A1, A2, …).
- **Kind:** Character, Equipment or **Kameo (only need one copy)**. It decides the Kameo weight, whether cards can be gear, whether they have a **Goal** control (equipment, and characters whose rarity tracks to the kard threshold or that have a Goal of F3 of their own), and which sources a card can pick. Kameo means only owning one counts. Switching a rarity to Kameo removes the cards of that rarity you already own straight away, with Undo. It also turns off its kards (and clears its kard count) and hides its fusion settings, since a Kameo has no fusion steps. Switching it back gives it 1 duplicate per level up to F10, which you can then edit.
- **Has guest cards:** shows the Guest checkbox on that rarity's cards. Unticking it only hides the checkbox, and it turns itself back on the next time the app loads while any card of that rarity is still a guest.
- **Color:** the rarity's color on badges and thumbnails.
- **Duplicates per step**, with **+ Level** and **− Level**. When the rarity has kards, the new step gets a kard cost straight away (usually 10, or 0 for Uncommon gear), which you can change under **Fusion Up Kards per step**. **− Level** removes cards that are now at or past the new top level, with a brief Undo.
- **Fusion Up Kards per step:** 0 means kards can't do that step.
- **↑** and **↓** move a rarity one place, with Undo, so you can keep characters, gear and Kameos together. Every list of rarities follows this order: Fusion rules, the card list and its filters, Completion on the Maxed page and the rarity pickers, and the first one is where new cards start. After a move the page scrolls just enough to keep that rarity's arrows on screen, so you can tap again to move it further. With a keyboard, Enter on an arrow moves the rarity and keeps focus there, so pressing again moves it again; holding Enter takes it to the top or bottom and stops. If another device moved that rarity or the one next to it just before the tap, it moves nothing.
- **Remove:** greyed out while any card uses the rarity. One tap, with Undo, unless the rarity has cards on the [Maxed](#maxed) record: then the button says how many ("Remove (12 maxed)") and takes two taps. If another device gives the rarity cards on the record just before a one-tap Remove, that tap does nothing and the button changes to ask for two. It also deletes the Kaskets that draw from that rarity and its cards on the Maxed record (its tooltip and the Undo say how many), and Undo brings them back too.
- **Rule changes and the Maxed record:** a change here that leaves cards done (**− Level** below cards already there, or making a rarity a Kameo) removes them with Undo, but doesn't put them on the [Maxed](#maxed) record, since you didn't max them in the game. Use **Paste maxed cards…** for any that are.

**+ Rarity** adds a new one.

### Currencies

- Each currency has a name and a per-day number: roughly how much you get each day. With it, the plan says when you can afford what it's saving for, and doesn't hold currency for a pack that ends before then.
- Balances live in the Plan's Wallet, not here.
- **✕** is greyed out while a pack uses the currency. Removing one has Undo, which also brings back its balance and per-day number.
- **+ Currency** adds one.
- Only the Blood Rubies currency the app came with gets the Realm Klash gear handling. Renaming it is fine, but deleting it and adding a new one loses that, so use Undo if you remove it by mistake.
- The plan works through currencies in this order: Souls, Blood Rubies, Dragon Krystals, then any you add. There's no way to reorder them.

### Blood Ruby gear order

The Realm Klash gear still to max, in the order Blood Rubies buy it. Move pieces with ↑ and ↓; the order syncs. Until you move anything, pieces go in this order: Shadow Sash, Moloch's Ball and Chain, Devastator, Datusha, Bane of the Moroi, Bloody Tomahawk, then the other five by name. Each piece's date assumes every piece above it is bought first. A piece whose store item is out of purchases is skipped for now. A piece with no store item on sale at all is listed under the order as "Not on sale now". Once you've moved pieces with ↑ and ↓, it keeps the place it had then and goes back to it when you add its store item again (a piece added later starts at the bottom); the line lists such pieces in that order.

### Klash Tower

**Show the Klash tab** adds the [Klash tab](#klash-tab). It's off on a new install, and the setting syncs. Turning it off hides the tab (going back to the Plan if it was open) and keeps your pool and pins; a new season doesn't clear them while it's off.

### Priority weights

Every card is being maxed, so all cards count the same. These weights only decide which copies the planner goes after first.

| Weight | Default | What it does |
|---|---|---|
| Reaching the Kard threshold | 1.5 | Copies that get a card to F3, where kards start to work, and every copy of a card marked **No kards**, since packs are the only way to get those. |
| Unlocking a new card | 1.3 | The first copy of a card you don't own. |
| Guest / limited card | 1.5 | Guest cards, since they're gone once their event ends. |
| Kameos | 0.25 | Kameo copies, kept low so gear and characters come first. |
| Already covered by Kards | 0.3 | Copies your kards would cover anyway. |
| Challenge Kameo | 0.2 | Kameos an Elder challenge gives for sure. On top of the Kameos weight. |
| Close-to-max bonus | 0.5 | Extra value as a card nears max (0.5 = +50% at max). |
| Limited-time pack urgency | 1.25 | Prefers packs with an end date. Used in What to buy only. |

An emptied box saves 0. **Reset weights** puts the defaults back, with no confirm, but with Undo.

### Data

- **Export backup** downloads `mkmax-backup-YYYY-MM-DD.json`. The date is in UTC, so a backup made late in the evening or early in the morning can carry the next or previous day. It doesn't include the sync token, folded cards or sort choices.
- **Import backup** replaces everything with the file, with no confirm and no Undo. Older files are upgraded, and any card already at its goal is removed. With sync on, it's uploaded. A backup made by a newer version of MK Max isn't imported: the app looks for the update instead, so tap **Reload** when MK Max says a new version is ready (or close MK Max and open it again), then import it. A problem shows as "Import failed: …". Picking the same file again imports it again, so you can go back to a backup you just imported. A file with no rarities gets the built-in ones.
- **Load sample data** loads the made-up set described in [Trying it with sample data](#trying-it-with-sample-data).
- **Erase everything** puts the app back to a fresh install, with no Undo. With sync on, the empty data is uploaded, so every connected device is erased. To reset just one device, disconnect it first (or export a backup). Folded cards, sort choices and the token stay.
- **Download unreadable data** and **Discard it** show only when the saved data couldn't be read. See [Where your data lives](#where-your-data-lives).

### Version

The bottom of Settings shows which version you have and the date of that change, for example `Version 06894c1 · 2026-09-27`. It only changes when the app itself does: the daily event schedule refresh keeps the same version. See [Updates](#updates).

## What's tracked

- **Diamond** characters to F10.
- **Guest** cards are Diamond, Gold or Kameo cards that only show up in packs during their event (Jason Voorhees only around Friday the 13th, for example), so they get extra weight. Tick **Guest** on the card; a rarity's Guest checkbox is controlled by **Has guest cards** in Settings, which is on for Diamond, Gold and both Kameos.
- **Gold** characters through F10 and then ascension (A1–A10, 1 copy per level). Not every Gold card ascends. The game calls the two caps Stage I Ascension (up to A5) and Stage II Ascension (up to A10), and each update makes another batch of Gold characters Stage I or Stage II, so each card's **Max** is F10 (no ascension), A5 (Stage I) or A10 (Stage II). When an update makes one of your cards Stage II, raise its **Max** to A10. Neither MK Mobile Base nor the wiki records which cap a card has, so set it on the card; new Gold cards start at A10. Any other saved cap shows as "not a real cap" so it's easy to spot and fix. Fusion Up Kards work on ascension steps too, in place of the duplicate. Each step also takes Ascension Kards (1, 1, 2, 2, 3, 3, 3, 4, 4, 5 from F10→A1 to A9→A10), a separate premium item from season passes. MK Max doesn't track them: until you have one, a copy of a card at F10 or past it waits on the card in the game, and its **Waiting** count here; once you ascend in the game, tap **Ascend** on the card. The Fusion Up Kard cost of each ascension step comes from the game (see [How it works](how-it-works.md#scoring)). Saves that still had the old guess of 10 a step got the real costs once; costs you'd changed yourself were kept.
- **Epic** (purple) and **Rare** (blue) equipment only until F3 (4 copies), because Fusion Up Kards finish them. A card's **Goal** setting can switch that to max, and a card marked **No kards** always goes to max. The 10 Realm Klash pieces are always tracked to max: they're Epic gear you buy outright with Blood Rubies, one guaranteed copy per store purchase, and no Fusion Up Kards are planned for them. To have the Kard plan finish Epic or Rare gear to F10 instead, set that rarity's **Track until** to Max in Settings → Fusion rules; its kards then finish one piece at a time (see [Fusion Up Kard plan](#fusion-up-kard-plan)).
- **Uncommon** (green) gear is tracked to max (F10), since it's farmed and maxed through tower runs. It has no Fusion Up Kards unless you turn them on in Settings → Fusion rules and enter the kard cost of each step. Tag it as tower gear and it shows under its tower on Cards → Tower gear.
- **Kameos** (Diamond and Gold) fuse to F10 in the game, but here you only track the ones you don't own yet. Add them under **Diamond Kameo** or **Gold Kameo**. Cards offers to switch a wrong tier to MK Mobile Base's (see [Find images and rarity fixes](#find-images-and-rarity-fixes)). When you get one, tap **+** and it's done, so it leaves the list (with Undo). Kameos sold in the Realm Klash store, or Kameo packs, go in as store items or packs like anything else.
- **Challenge Kameos:** the Gold Kameo of a challenge character (for example Kotal Kahn, Dark Lord) is earned by finishing that character's Elder challenge when it comes around as an event. These Kameos are tagged **Elder challenge**. The app has a list of the Gold challenge characters (from the MK Mobile wiki's Challenge Mode page), and any Gold Kameo you add that matches it is tagged automatically. Only the Gold Kameo rarity is tagged, and the name match ignores word order. You can change a card's source on the card itself, and removing the tag sticks. Challenges that no longer run are kept out of the list. When a challenge Kameo's challenge is on or coming up, its card shows the dates and the Plan lists it under **Elder challenges**.
- **Krypt and tower gear, and challenge Kameos** are tagged with their source. They're tracked, but only planned for when a pack you've entered actually drops them.
- **Done cards are removed:** when a card reaches its goal, the app takes it off your list; if that's its top level, it goes on the [Maxed](#maxed) record. It's also removed from any pack drop lists, and a store item that only sold that card is deleted too. The goal is max for Diamond, the card's own ascension cap for Gold, F3 for Rare and Epic unless the card's **Goal** is Max, it's marked **No kards** or it's Realm Klash gear, F10 for Uncommon, and owning one for Kameos. Right after this happens you can use **Undo**; its label says the card "is maxed and removed", or "is done and removed" for a card done at F3 (its kard threshold) and for cards a Settings rule change removes. Any card that's already at its goal is removed when the app loads, when you import a backup, or when a sync brings one in.

**Not modelled on purpose:** Koins, duplicate refunds, tower and Krypt drops as pack sources, and guest-event dates. Urgency comes from the pack end dates you enter or the event schedule provides.

## Your data, offline use and updates

### Where your data lives

- Your data is saved in this browser only. Each browser, browser profile and device has its own copy.
- Clearing the site's data in the browser deletes it.
- Browsers can also clear it by themselves: Safari does for a site used in a Safari tab that hasn't been opened for 7 days, and others may when the device runs low on space. The app asks the browser to keep its data, but the browser decides. Some browsers, such as Firefox, ask you whether to let MK Max store data in persistent storage; choosing **Allow** protects it from being cleared, and if you close the question without choosing, it asks again next time. Installing the app (see [Opening and installing](#opening-and-installing)) or turning on [sync](#sync-between-devices) protects against this.
- If the browser won't let the app save (as in some private windows), changes are lost when the page closes, with no warning.
- Two open tabs of the app overwrite each other's saves. Keep one open.
- If the saved data is from a newer version of MK Max (this version opened after an update was rolled back, or another tab running the newer version saved it while this one was open), the app shows it (a tab that was already open keeps showing what it had) but changes nothing: taps aren't saved, Import, Load sample data, Erase everything and Undo do nothing (Settings says so), the pack editor's Save is greyed out with a note, and sync is paused (Connect and Sync now are greyed out), so the data isn't saved back in an older format that would drop what this version doesn't know, like the Maxed record. A notice at the top of every tab says so. **Export backup** still works and downloads the data exactly as it's saved, newer parts included. It looks for the update itself; to update, tap **Reload** when MK Max says a new version is ready, or close MK Max and open it again.
- If the saved data can't be read, the app starts fresh and keeps the unreadable copy. Settings → Data then offers **Download unreadable data** and **Discard it** (two taps), and the Get started card on Plan points there. With sync on, the app downloads your gist's copy instead of uploading the empty data over it. If this version can't read the gist's copy either, sync leaves it alone and waits for an update.
- Settings → **Export backup** saves a copy, and [sync](#sync-between-devices) keeps your devices in step.
- Folded cards, sort choices and the sync token are kept per device. They aren't in backups and don't sync.

### Offline

- **Works offline:** everything you've entered, the plan, and logging purchases.
- The event schedule and MK Mobile Base's card list fall back to the last copy the app fetched, also when the connection is so slow it hasn't loaded in 4 seconds. So once the app has been opened online, the [Klash tab](#klash-tab), the rarity fixes and **Completion** on the Maxed page work offline too. Card art you've already seen is kept (up to 500 images, for 90 days), except art MK Mobile Base shows only on a card's own page (a few new Kameos, such as Mileena - Assassin), which isn't kept for offline use, and the Klash tab's pool art (see [The season pool](#the-season-pool)).
- **Needs a connection:** new card art, **Find images** and sync. Sync catches up when you're back online.

### Updates

- An app left open looks for a new version when you pull to refresh, when you come back to it after half an hour or more, when sync or another tab finds data from a newer version, and when you import a backup from a newer version (and when it's fully closed and reopened). If a new version is out, a bar above every page, which stays put as you scroll, says **A new version of MK Max is ready** with **Reload**. MK Max never reloads by itself, so nothing you're in the middle of (a form, a pasted list, a pull you're logging) is lost; it switches when you tap Reload, or the next time it opens with no copy of it already open.
- If you have MK Max open in more than one place, tapping Reload in one only reloads that one; the others keep the bar. A copy that was in the background when you tapped it shows the bar when you come back to it.
- In a browser that doesn't run MK Max's offline support (a private window, or some apps' built-in browsers), there's no bar: a new version loads the next time MK Max is opened.
- The daily refresh of the event schedule and the card catalog isn't a new version, so it doesn't bring up the bar.
- Updates never change your data, apart from the one-time upgrade of older saves.
- Settings shows which [version](#version) you have.

### Things the app does by itself

- Adds MK Mobile Base art to cards that have none.
- Takes the Realm Klash season end from the event schedule.
- Clears the Klash Tower pool and pins when the schedule shows a new Realm Klash season, with Undo, only while the Klash tab is on.
- Re-reads the event schedule and the card catalog when you come back after an hour or more, and tries again when you come back if no download has worked yet.
- Looks for a new version when you come back after half an hour or more (it only brings up the Reload bar).
- Tries card art that didn't load again when the device comes back online, and when you come back to the app while online (at most every 5 minutes, sooner once an image loads again). See **Image** under [A card on the list](#a-card-on-the-list).
- Updates countdowns and the plan every minute, and again when you come back to the app after being away for half a minute or more, so a pack that ended while it was in the background stops being planned.
- Removes cards already at their goal when it loads.

The art doesn't count as a change for sync: every device adds the same art by itself, so it never makes two devices ask which copy to keep.

## When something looks wrong

**The Plan says "No worthwhile purchases".** Check for:

- Balances at 0, or too low for any pack.
- Packs with no drop chances entered.
- A cost of 0.
- Packs that have expired.
- Purchase limits used up.
- Packs that only drop maxed or untracked cards.
- Blood Rubies being held for the Realm Klash gear.

**A pack I added never shows in What to buy.** The same list, plus **Cards per purchase** or a chance entered wrong, or currency being held for a better pack you can't afford yet (see [Next best and Next](#next-best-and-next)).

**Blood Ruby packs are missing while a seasonal item is leaving.** That's on purpose: gear comes first, and there's no override. Change the gear order, or wait until the gear is maxed.

**A pack tops Pack ranking but isn't planned.** See [Pack ranking](#pack-ranking).

**There's no Epic or Rare kard box.** See [Wallet](#wallet). Gear stops at F3 by default, and you finish it with kards in the game yourself. The box shows once that rarity's **Track until** is Max in Settings → Fusion rules. Setting one card's **Goal** to Max doesn't do it.

**I forgot to log purchases.** Tap **I bought one** for each (it takes off the cost). Or set **Already bought** in the editor (it doesn't touch balances) and fix the balance and card levels by hand. For a pull you logged by mistake, use − on Cards (on the card's **Waiting** count if the copy went there).

**A card disappeared.** It reached its goal, or was already at its goal when the app loaded, a backup was imported or a sync came in. One that left at its top level is on Cards → [Maxed](#maxed). Once the Undo bar has gone, add it again, along with its place in any packs; for a card on the Maxed record, take it off there first with **✕**. Changing **Track until** or **− Level** in Fusion rules can also remove cards.

**The schedule is wrong, or a pack is missing.** Check the schedule's date in the season box or **In the shop**: MK Mobile Base sometimes takes a few days to catch up, and if the date is much older than that, the daily refresh has stopped. Edit the pack, or add it with **+ Add pack**. The season box can't be overridden while the schedule covers the season. Times from the schedule are shown in your local time.

**I tapped Not needed by mistake.** Only the Undo bar brings it back.

**The sync pill says "Sync needs you" or "Sync error".** See [Sync between devices](#sync-between-devices).

**I lost my data.** See [Where your data lives](#where-your-data-lives). Import a backup, or connect sync to download the copy in your gist. If Settings → Data says the saved data couldn't be read, download it there before you discard it.

## Notes for older saves

These notes are about changes to saved data over time. You can skip them.

- Older saves got the Uncommon rarity added once; if you delete it, it stays deleted.
- When challenge tagging came in, Kameos already in the app were tagged once.
- Challenges that no longer run are taken off the challenge list (so far Klassic Ermac, whose Kameo comes from packs now), and a Kameo tagged before its challenge was retired gets untagged once.
- The older hand-kept per-tower counts were dropped.
- Tower gear naming one tower in different capitals, spaces or apostrophes was given one spelling once (version 18): the one the Tower list on Cards shows.
- Saves from version 19 can hold copies waiting on Ascension Kards. A copy of MK Max from before that won't sync or import such a save, so open MK Max again on every device to update it.
- Saves from version 20 can hold the Klash Tower pool, pins and switch. A copy of MK Max from before that won't sync or import such a save, so open MK Max again on every device to update it.
- Kaskets entered by hand under one of the four shop names were turned into Kaskets once, if the save still had that rarity, so their odds now follow your cards.
