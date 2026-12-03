// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { defaultState } from '../defaults';
import { StoreProvider, useStore } from '../store';
import { PlanProvider } from '../planner';
import App from '../App';
import TowerView from './TowerView';
import type { AppState } from '../types';

// A small catalog: 3 Diamond and 3 Gold fighters with stats, a Kameo of each rarity and one weapon.
const fighter = (name: string, rarity: string, attack: number) => ({ kind: 'character', name, rarity, slug: name, attack, health: 0, tags: [] });
const items = [
  { ...fighter('Diamond One', 'diamond', 90), image: 'https://art.test/one.png' },
  fighter('Diamond Two', 'diamond', 80),
  fighter('Diamond Three', 'diamond', 70),
  fighter('Gold One', 'gold', 30),
  fighter('Gold Two', 'gold', 20),
  fighter('Gold Three', 'gold', 10),
  { kind: 'kameo', name: 'Diamond Kameo', rarity: 'diamond', slug: 'dk', class: ['Outworld'], tags: [] },
  { kind: 'equipment', name: 'Rare Blade', rarity: 'rare', slug: 'rb', slot: 'weapon', tags: [] },
  // Gear MK Mobile Base gives no slot: listed with "no data".
  { kind: 'equipment', name: 'Rare Charm', rarity: 'rare', slug: 'rc', tags: [] },
  // A fighter and the Kameo of its exact version, for the pin picker's same-version rule.
  fighter('Kabal Black Dragon', 'diamond', 60),
  { kind: 'kameo', name: 'Kabal - Black Dragon', rarity: 'diamond', slug: 'kbd', class: ['Black Dragon'], tags: [] },
];

/** What App's Undo bar would say, and the saved planner. */
function Probe() {
  const { lastUndo } = useStore();
  return <output data-testid="undo">{lastUndo?.label ?? ''}</output>;
}
const saved = () => (JSON.parse(localStorage.getItem('mkmax:v1')!) as AppState).klashTower!;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-01-12T12:00:00'));
  vi.stubGlobal('fetch', (url: string) =>
    String(url).endsWith('catalog.json') ? Promise.resolve(new Response(JSON.stringify({ items }))) : Promise.reject(new Error('offline')),
  );
});
afterEach(() => {
  vi.restoreAllMocks();
  cleanup();
  localStorage.clear();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  history.replaceState(null, '', '#');
});

// The Klash tab hears about failed images once a frame (src/ui.tsx), so a test waits one out.
const nextFrame = () => act(() => new Promise<void>((done) => requestAnimationFrame(() => done())));

function renderTower(k: AppState['klashTower'], cards: AppState['cards'] = defaultState().cards) {
  const s = defaultState();
  s.cards = cards;
  s.realmKlashSeasonEnd = '2026-01-24T11:00';
  s.klashTower = k;
  localStorage.setItem('mkmax:v1', JSON.stringify(s));
  render(
    <StoreProvider>
      <PlanProvider>
        <TowerView />
        <Probe />
      </PlanProvider>
    </StoreProvider>,
  );
}

describe('Klash Tower: the Settings switch and the tab', () => {
  // Value: protects=the Klash tab shows only while Settings → Klash Tower is on, and turning it off while it's open
  // goes back to the Plan and keeps the pool; fails_when=the tab shows by default, the switch doesn't add it, or a hidden
  // tab stays open; why_new=new tab; seam=none; no_claim=swipes between tabs
  it('shows the tab only while the switch is on, and leaves it for the Plan when turned off', async () => {
    const s = defaultState();
    s.klashTower = { enabled: false, pool: ['character:diamond one'], pins: {}, season: null };
    localStorage.setItem('mkmax:v1', JSON.stringify(s));
    history.replaceState(null, '', '#tower');
    render(
      <StoreProvider>
        <PlanProvider>
          <App />
        </PlanProvider>
      </StoreProvider>,
    );
    const nav = within(screen.getByRole('navigation', { name: 'Tabs' }));
    // A link to the hidden tab opens the Plan.
    expect(nav.queryByRole('button', { name: 'Klash' })).toBeNull();
    expect(nav.getByRole('button', { name: 'Plan' }).getAttribute('aria-current')).toBe('page');
    fireEvent.click(nav.getByRole('button', { name: 'Settings' }));
    fireEvent.click(screen.getByLabelText('Show the Klash tab'));
    fireEvent.click(nav.getByRole('button', { name: 'Klash' }));
    expect(await screen.findByRole('heading', { name: 'Klash Tower' })).toBeTruthy();
    // Turned off from elsewhere (another device's sync, say) while it's open.
    fireEvent.click(nav.getByRole('button', { name: 'Settings' }));
    fireEvent.click(screen.getByLabelText('Show the Klash tab'));
    expect(nav.queryByRole('button', { name: 'Klash' })).toBeNull();
    expect(saved()).toEqual({ enabled: false, pool: ['character:diamond one'], pins: {}, season: null });
  });
});

describe('Klash Tower: the pool and the floors', () => {
  // Value: protects=ticking cards fills the floors, the first tick stamps the season the pool is for, and an emptied pool
  // forgets it; fails_when=the floors don't follow the pool or the season is never set (a new season couldn't clear it);
  // why_new=new screen; seam=fetch serves a small catalog; no_claim=the builder's choices (klash.test.ts)
  it('fills the floors from the ticked pool and stamps the season on the first tick', async () => {
    renderTower({ enabled: true, pool: [], pins: {}, season: null });
    fireEvent.click(await screen.findByText(/^Diamond characters/));
    for (const name of ['Diamond One', 'Diamond Two', 'Diamond Three']) fireEvent.click(screen.getByLabelText(name));
    expect(saved().season).toBe('2026-01-24T11:00');
    const floor5 = within(screen.getByRole('region', { name: 'Floor 5' }));
    expect(['Diamond One', 'Diamond Two', 'Diamond Three'].every((n) => floor5.queryByText(n))).toBe(true);
    expect(floor5.getByText('Needs a Diamond Kameo.')).toBeTruthy();
    fireEvent.click(within(screen.getByRole('region', { name: 'Season pool' })).getByText('Clear pool'));
    fireEvent.click(screen.getByText('Tap again to confirm'));
    expect(saved()).toEqual({ enabled: true, pool: [], pins: {}, season: null });
    expect(screen.getByTestId('undo').textContent).toBe('Cleared the Klash pool');
  });

  // Value: protects=a card can be pinned only to floors its rarity may go on, a full floor is refused, and unticking a
  // pinned card drops its pin with Undo; fails_when=an illegal or 4th pin is offered, or a pin outlives its card;
  // why_new=new screen; seam=none; no_claim=how the builder honours pins (klash.test.ts)
  it('pins to legal floors only, refuses a full floor, and drops the pin when the card is unticked', async () => {
    const pool = ['character:diamond one', 'character:diamond two', 'character:diamond three', 'character:gold one', 'kameo:diamond kameo'];
    renderTower({ enabled: true, pool, pins: { 'character:diamond one': 4, 'character:diamond two': 4, 'character:diamond three': 4 }, season: '2026-01-24T11:00' });
    const goldPin = (await screen.findByLabelText('Floor for Gold One')) as HTMLSelectElement;
    expect([...goldPin.options].map((o) => [o.textContent, o.disabled])).toEqual([
      ['Pin to…', false],
      ['Floor 1', false],
      ['Floor 2', false],
      ['Floor 3', false],
      ['Floor 4 (full)', true],
    ]);
    fireEvent.change(goldPin, { target: { value: '2' } });
    expect(saved().pins['character:gold one']).toBe(2);
    expect(screen.getByTestId('undo').textContent).toBe('Pinned Gold One to floor 2');
    fireEvent.click(screen.getByText(/^Gold characters/));
    fireEvent.click(screen.getByLabelText('Gold One'));
    expect([saved().pool.includes('character:gold one'), saved().pins['character:gold one']]).toEqual([false, undefined]);
    expect(screen.getByTestId('undo').textContent).toBe('Removed Gold One from the Klash pool');
  });

  // Value: protects=the pool search matches words in any order, opens the groups it finds cards in, and hides groups with
  // no match; ✕ clears it, keeps focus in the box and leaves groups opened by hand open; fails_when=search becomes a plain
  // substring match ("one diamond" finds nothing), a group stays folded while searching, or clearing folds a group the
  // user opened; why_new=no test types in the search box; seam=fetch serves a small catalog; no_claim=nameKey
  // spelling rules (names.test.ts)
  it('searches the pool by words in any order', async () => {
    renderTower({ enabled: true, pool: [], pins: {}, season: null });
    const pool = within(await screen.findByRole('region', { name: 'Season pool' }));
    const group = (label: RegExp) => pool.getByText(label).closest('details') as HTMLDetailsElement;
    fireEvent.click(pool.getByText(/^Diamond Kameos/));
    await act(async () => {}); // the toggle event
    fireEvent.change(pool.getByLabelText('Search the pool'), { target: { value: 'ONE  diamond' } });
    expect(pool.getByLabelText('Diamond One')).toBeTruthy();
    expect([pool.queryByLabelText('Diamond Two'), pool.queryByLabelText('Gold One'), pool.queryByText(/^Gold characters/)]).toEqual([null, null, null]);
    expect((pool.getByText(/^Diamond characters/).closest('details') as HTMLDetailsElement).open).toBe(true);
    fireEvent.click(pool.getByLabelText('Clear the search'));
    await act(async () => {});
    expect([(pool.getByLabelText('Search the pool') as HTMLInputElement).value, pool.queryByLabelText('Clear the search')]).toEqual(['', null]);
    expect(document.activeElement).toBe(pool.getByLabelText('Search the pool'));
    // Clearing folds the groups the search opened, and leaves the one opened by hand open.
    expect([group(/^Diamond characters/).open, group(/^Gold characters/).open, group(/^Diamond Kameos/).open]).toEqual([false, false, true]);
    // A group opened by hand, then folded during a search, opens again for the next search.
    fireEvent.click(pool.getByText(/^Diamond characters/));
    await act(async () => {});
    const search = (value: string) => fireEvent.change(pool.getByLabelText('Search the pool'), { target: { value } });
    search('two');
    fireEvent.click(pool.getByText(/^Diamond characters/));
    await act(async () => {});
    expect(group(/^Diamond characters/).open).toBe(false);
    search('');
    await act(async () => {});
    search('two');
    expect(group(/^Diamond characters/).open).toBe(true);
    // Folded and opened again by hand during a search, it stays open when the search is cleared.
    fireEvent.click(pool.getByText(/^Diamond characters/));
    await act(async () => {});
    fireEvent.click(pool.getByText(/^Diamond characters/));
    await act(async () => {});
    search('');
    await act(async () => {});
    expect(group(/^Diamond characters/).open).toBe(true);
  });

  // Value: protects=ticking the first card keeps the pool's checkboxes in place, so keyboard focus and folded groups
  // survive; fails_when=the pool sits in a different wrapper with and without floors; why_new=the floors now come after
  // the pool; seam=fetch serves a small catalog; no_claim=floor contents (other tests)
  it('keeps the pool in place when the first card is ticked', async () => {
    renderTower({ enabled: true, pool: [], pins: {}, season: null });
    const pool = within(await screen.findByRole('region', { name: 'Season pool' }));
    fireEvent.click(pool.getByText(/^Diamond characters/));
    await act(async () => {});
    const box = pool.getByLabelText('Diamond One');
    fireEvent.click(box);
    await act(async () => {});
    expect(screen.getByLabelText('Diamond One')).toBe(box);
  });

  // Value: protects=pool and floor rows show the card art Cards shows: your own card's first, else MK Mobile Base's, else
  // initials; fails_when=the art is missing, or the catalog's replaces art you pasted; why_new=rows had no art;
  // seam=fetch serves a small catalog; no_claim=broken-image fallback (CardThumb, ui.test.tsx)
  it('shows your own card art first, then MK Mobile Base art, in the pool and on the floors', async () => {
    const own = { id: 'c1', name: 'Diamond Two', rarityId: 'diamond', fusion: 3, guest: false, imageUrl: 'https://own.test/two.png' };
    // Named with a variant MK Mobile Base leaves off, which Cards matches by its base name.
    const variant = { id: 'c2', name: 'Gold One, Nightmare', rarityId: 'gold', fusion: 3, guest: false, imageUrl: 'https://own.test/gold-one.png' };
    // Also named by base name only: Diamond Two's own exact-name art comes first, whatever the card order.
    const twoVariant = { id: 'c3', name: 'Diamond Two, Klassic', rarityId: 'diamond', fusion: 3, guest: false, imageUrl: 'https://own.test/two-klassic.png' };
    renderTower({ enabled: true, pool: ['character:diamond one', 'character:diamond two'], pins: {}, season: '2026-01-24T11:00' }, [twoVariant, own, variant]);
    const pool = within(await screen.findByRole('region', { name: 'Season pool' }));
    fireEvent.click(pool.getByText(/^Diamond characters/));
    fireEvent.click(pool.getByText(/^Gold characters/));
    const art = (name: string) => pool.getByLabelText(name).closest('label')!.querySelector('img')?.getAttribute('src');
    expect([art('Diamond One'), art('Diamond Two'), art('Diamond Three'), art('Gold One')]).toEqual([
      'https://art.test/one.png',
      'https://own.test/two.png',
      undefined,
      'https://own.test/gold-one.png',
    ]);
    expect(pool.getByLabelText('Diamond Three').closest('label')!.textContent).toContain('DT');
    const floor5 = screen.getByRole('region', { name: 'Floor 5' });
    expect([...floor5.querySelectorAll('img')].map((i) => i.getAttribute('src'))).toEqual(['https://art.test/one.png', 'https://own.test/two.png']);
  });

  // Generated on 2026-12-03 (/review of PR #24)
  // Value: protects=your own art that fails to load gives way to MK Mobile Base's, older wiki art gives way to MK
  // Mobile Base's as on Cards, pool rows mark MK Mobile Base links so the offline store skips them while floor rows
  // don't, and gear with no data is named "Name, no data"; fails_when=the broken-image check, the wiki-art rule or the
  // pool mark is dropped from the art, or the checkbox loses its "no data" name; why_new=the PR's art test covered only
  // working art, and no pool item lacked data; seam=fetch serves a small catalog, the img error event is fired by hand;
  // no_claim=what the service worker does with the mark (pwaConfig.test.ts)
  it('falls back to MK Mobile Base art, marks pool art, and names cards with no data', async () => {
    const dead = 'https://own.test/one-dead.png';
    const base = (n: string) => ({ name: n, rarityId: 'diamond', fusion: 3, guest: false });
    const cards = [
      { id: 'c1', ...base('Diamond One'), imageUrl: dead },
      // Older wiki art (a wiki title, no image page) for a card MK Mobile Base has no art for: kept.
      { id: 'c3', ...base('Diamond Three'), imageUrl: 'https://wiki.test/three.png', wikiTitle: 'Diamond Three' },
      // Art from MK Mobile Base's own storage, which the offline store keeps unless marked.
      { id: 'c2', ...base('Diamond Two'), imageUrl: 'https://mkmobilebase.com/storage/articles/two.webp' },
    ];
    renderTower({ enabled: true, pool: ['character:diamond one', 'character:diamond two'], pins: {}, season: '2026-01-24T11:00' }, cards);
    const pool = within(await screen.findByRole('region', { name: 'Season pool' }));
    fireEvent.click(pool.getByText(/^Diamond characters/));
    fireEvent.click(pool.getByText(/^Rare gear/));
    const img = (name: string) => pool.getByLabelText(name).closest('label')!.querySelector('img');
    const before = img('Diamond One')?.getAttribute('src');
    fireEvent.error(img('Diamond One')!);
    await nextFrame();
    const floor5 = screen.getByRole('region', { name: 'Floor 5' });
    expect([
      before,
      img('Diamond One')?.getAttribute('src'),
      img('Diamond Three')?.getAttribute('src'),
      img('Diamond Two')?.getAttribute('src'),
      [...floor5.querySelectorAll('img')].map((i) => i.getAttribute('src')).at(-1),
      !!pool.queryByLabelText('Rare Charm, no data'),
    ]).toEqual([
      dead,
      'https://art.test/one.png',
      'https://wiki.test/three.png',
      'https://mkmobilebase.com/storage/articles/two.webp?klash-pool',
      'https://mkmobilebase.com/storage/articles/two.webp',
      true,
    ]);
  });

  // Generated on 2026-12-03 (/gstack-ship review of the Klash art review fix)
  // Value: protects=offline, art that fails gives way to MK Mobile Base's (cached) art on the floors as in the pool, and a
  // failed marked pool link leaves the floor's unmarked link alone; fails_when=the Klash tab reads only failures counted
  // online, or the pool checks failures against the unmarked link, or coming back online leaves rows on their fallback;
  // why_new=the other art test runs online with art on a host the pool doesn't mark; seam=navigator.onLine stubbed, the
  // img error and window online events fired by hand; no_claim=the real service worker cache or the browser's own
  // offline detection
  it('falls back to MK Mobile Base art offline too, keeping pool and floor failures apart, and starts over online', async () => {
    const own = 'https://mkmobilebase.com/storage/articles/one.webp';
    const onLine = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    renderTower({ enabled: true, pool: ['character:diamond one'], pins: {}, season: '2026-01-24T11:00' }, [
      { id: 'c1', name: 'Diamond One', rarityId: 'diamond', fusion: 3, guest: false, imageUrl: own },
    ]);
    const pool = within(await screen.findByRole('region', { name: 'Season pool' }));
    fireEvent.click(pool.getByText(/^Diamond characters/));
    const poolImg = () => pool.getByLabelText('Diamond One').closest('label')!.querySelector('img');
    const floorImg = () => [...screen.getByRole('region', { name: 'Floor 5' }).querySelectorAll('img')].find((i) => i.getAttribute('src')?.includes('one'));
    const before = [poolImg()?.getAttribute('src'), floorImg()?.getAttribute('src')];
    fireEvent.error(poolImg()!);
    await nextFrame();
    const afterPool = [poolImg()?.getAttribute('src'), floorImg()?.getAttribute('src')];
    fireEvent.error(floorImg()!);
    await nextFrame();
    const afterFloor = floorImg()?.getAttribute('src');
    // Back online, both rows start over from the card's own art.
    onLine.mockReturnValue(true);
    act(() => void window.dispatchEvent(new Event('online')));
    await nextFrame();
    const backOnline = [poolImg()?.getAttribute('src'), floorImg()?.getAttribute('src')];
    expect([before, afterPool, afterFloor, backOnline]).toEqual([
      [`${own}?klash-pool`, own],
      ['https://art.test/one.png', own],
      'https://art.test/one.png',
      [`${own}?klash-pool`, own],
    ]);
  });

  // Generated on 2026-12-03 (/review of PR #24)
  // Value: protects=older wiki art gives way to MK Mobile Base's art when the site has some, as Cards replaces it;
  // fails_when=the wantsCatalogImage check is dropped from the pool art; why_new=no test had wiki art; seam=fetch
  // serves a small catalog; no_claim=Cards' own replacement of the stored link (CardsView tests)
  it("shows MK Mobile Base art in place of your card's older wiki art", async () => {
    const wiki = { id: 'c1', name: 'Diamond One', rarityId: 'diamond', fusion: 3, guest: false, imageUrl: 'https://wiki.test/one.png', wikiTitle: 'Diamond One' };
    renderTower({ enabled: true, pool: [], pins: {}, season: null }, [wiki]);
    const pool = within(await screen.findByRole('region', { name: 'Season pool' }));
    fireEvent.click(pool.getByText(/^Diamond characters/));
    expect(pool.getByLabelText('Diamond One').closest('label')!.querySelector('img')?.getAttribute('src')).toBe('https://art.test/one.png');
  });

  // Value: protects=a ticked card the catalog no longer lists is reported and can be removed, never silently dropped;
  // fails_when=it vanishes from view but stays in the save; why_new=pool keys outlive catalog renames; seam=none
  it('reports ticked cards the card list no longer has, and removes them', async () => {
    renderTower({ enabled: true, pool: ['character:diamond one', 'character:gone fighter'], pins: { 'character:gone fighter': 2 }, season: null });
    expect(await screen.findByText(/1 ticked card isn’t in MK Mobile Base's card list any more/)).toBeTruthy();
    fireEvent.click(screen.getByText('Remove it'));
    expect(saved()).toEqual({ enabled: true, pool: ['character:diamond one'], pins: {}, season: null });
  });
});

describe('Klash Tower: review fixes', () => {
  // Regression: /ship review on 2026-11-20 (testing and red team) — a tick kept the pool's old season, so cards ticked
  // onto last season's pool were cleared with it later.
  // Value: protects=a tick stamps the season the pool is ticked in; fails_when=the old season is kept while the pool is
  // non-empty; why_new=only a first tick on an empty pool was tested; seam=none; no_claim=the clear itself (App.test.tsx)
  it('moves a pool to the current season when a card is ticked onto it', async () => {
    renderTower({ enabled: true, pool: ['character:diamond one'], pins: {}, season: '2026-01-10T11:00' });
    fireEvent.click(await screen.findByText(/^Diamond characters/));
    fireEvent.click(screen.getByLabelText('Diamond Two'));
    expect(saved().season).toBe('2026-01-24T11:00');
  });

  // Regression: /ship review on 2026-11-20 (testing) — a Kameo could be pinned to the floor of its exact-version fighter,
  // and the builder then set the pin aside unseen.
  // Value: protects=the pin picker refuses the floor where the same version is pinned, in both directions; fails_when=the
  // floor is offered; why_new=pin limits were tested for full floors only; seam=none; no_claim=the builder's handling
  it("doesn't offer the floor where a card's exact version is pinned", async () => {
    renderTower({ enabled: true, pool: ['character:black dragon kabal', 'kameo:black dragon kabal'], pins: { 'character:black dragon kabal': 5 }, season: '2026-01-24T11:00' });
    const kameoPin = (await screen.findByLabelText('Floor for Kabal - Black Dragon')) as HTMLSelectElement;
    expect([...kameoPin.options].map((o) => [o.textContent, o.disabled])).toEqual([
      ['Pin to…', false],
      ['Floor 4', false],
      ['Floor 5 (its fighter is there)', true],
    ]);
  });
});

describe('Klash Tower: no card list', () => {
  // Value: protects=with no card list the tab says so and Try again loads it once it's back; fails_when=Loading… stays
  // forever or Try again doesn't fetch; why_new=new screen; seam=fetch fails, then serves the list; no_claim=the
  // service worker's offline copy (pwaConfig.test.ts)
  it('says it can’t load card data and tries again', async () => {
    // The catalog loaded by earlier tests in this file is cached, so this checks the message in its own module.
    vi.resetModules();
    vi.stubGlobal('fetch', () => Promise.reject(new Error('offline')));
    const { StoreProvider: Store } = await import('../store');
    const { PlanProvider: Plan } = await import('../planner');
    const { default: Tower } = await import('./TowerView');
    localStorage.setItem('mkmax:v1', JSON.stringify({ ...defaultState(), klashTower: { enabled: true, pool: [], pins: {}, season: null } }));
    render(
      <Store>
        <Plan>
          <Tower />
        </Plan>
      </Store>,
    );
    expect(await screen.findByText("Can't load card data. Check your connection.")).toBeTruthy();
    vi.stubGlobal('fetch', () => Promise.resolve(new Response(JSON.stringify({ items }))));
    await act(async () => fireEvent.click(screen.getByText('Try again')));
    expect(await screen.findByRole('region', { name: 'Season pool' })).toBeTruthy();
  });
});
