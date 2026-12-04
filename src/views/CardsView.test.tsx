// @vitest-environment jsdom
import { useEffect, useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { defaultState } from '../defaults';
import { StoreProvider, useStore } from '../store';
import { PlanProvider } from '../planner';
import { SyncLoop } from '../syncLoop';
import { wikiUrl } from '../wiki';
import { loadCatalog } from '../catalog';
import CardsView, { type CardsPage } from './CardsView';

/** Hands the store, as each render sees it, to the test, as any view would use it. */
function Grab({ onRender }: { onRender: (store: ReturnType<typeof useStore>) => void }) {
  onRender(useStore());
  return null;
}

beforeEach(() => {
  // The event schedule isn't needed here; keep the test off the network.
  vi.stubGlobal('fetch', () => Promise.reject(new Error('offline')));
  // The Tower controls go by how the user last acted on the whole page (keys or a tap), which outlives a test: start each
  // one from a tap, whatever the last test pressed.
  fireEvent.pointerDown(document.body);
  // jsdom says the page has focus only while an element holds it, but these tests blur boxes they never focused; a real
  // window has focus whatever holds it, and a Tower box ignores a blur that comes with the window losing focus.
  vi.spyOn(document, 'hasFocus').mockReturnValue(true);
});
afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('Cards: Fusion Up Kards', () => {
  // Value: protects=Use N kards fuses one step, and a tap with too few kards left saves nothing; fails_when=the button's
  // noChange check is flipped (no tap ever fuses) or dropped (a tap that does nothing still stamps the save); why_new=
  // review (testing: only the Plan's copy of this line was tested); seam=SyncLoop.nextStamp spied to count saves;
  // no_claim=the Plan's button (PlanView.test.tsx)
  it('fuses once with Use N kards, and a second tap with no kards left saves nothing', () => {
    const s = defaultState();
    s.rarities.find((r) => r.id === 'diamond')!.fusionUpKards = 1;
    s.cards = [{ id: 'scorpion', name: 'Scorpion', rarityId: 'diamond', fusion: 4, guest: false }];
    localStorage.setItem('mkmax:v1', JSON.stringify(s));
    render(
      <StoreProvider>
        <PlanProvider>
          <CardsView sub="cards" onSub={() => {}} />
        </PlanProvider>
      </StoreProvider>,
    );
    const stamps = vi.spyOn(SyncLoop.prototype, 'nextStamp');
    const use = screen.getByRole('button', { name: 'Use 1 kard' });
    // Both taps land before React draws again, so the second still shows the kard the first used.
    act(() => {
      use.click();
      use.click();
    });
    const saved = JSON.parse(localStorage.getItem('mkmax:v1')!);
    expect(saved.cards[0].fusion).toBe(5);
    expect(saved.rarities.find((r: { id: string }) => r.id === 'diamond').fusionUpKards).toBe(0);
    expect(stamps).toHaveBeenCalledTimes(1);
  });
});

describe('Cards: the copies filter', () => {
  // Regression: /ship adversarial review on 2026-11-20 — Use N kards didn't keep its card listed, so a fuse to F10 that
  // brought back a stored waiting count made the card vanish from Needs copies with the tap.
  // Value: protects=a card fused with kards under Needs copies stays listed once all its copies are waiting; fails_when=
  // fuse stops calling keepListed; why_new=only level, Waiting and Max taps were kept; seam=none; no_claim=Undo of the fuse
  it('keeps a card fused with kards listed under Needs copies once all its copies are waiting', () => {
    const s = defaultState();
    s.rarities.find((r) => r.id === 'gold')!.fusionUpKards = 99;
    // F9 (10) with A5 (16) as Max and 5 copies saved as waiting: none count below F10, all 5 do once a fuse reaches it.
    s.cards = [{ id: 'kenshi', name: 'Kenshi, Elder God', rarityId: 'gold', fusion: 10, maxLevel: 16, waiting: 5, guest: false }];
    localStorage.setItem('mkmax:v1', JSON.stringify(s));
    render(
      <StoreProvider>
        <PlanProvider>
          <CardsView sub="cards" onSub={() => {}} />
        </PlanProvider>
      </StoreProvider>,
    );
    fireEvent.change(screen.getByRole('combobox', { name: 'Filter by owned' }), { target: { value: 'needs' } });
    fireEvent.click(screen.getByRole('button', { name: /^Use \d+ kards?$/ }));
    expect(JSON.parse(localStorage.getItem('mkmax:v1')!).cards[0].fusion).toBe(11);
    expect(screen.getByText('Kenshi, Elder God')).toBeTruthy();
    expect(screen.getByText('all copies waiting')).toBeTruthy();
  });

  // Value: protects=Needs copies lists the Gold cards packs can still help and All copies waiting the ones only an
  // Ascension Kard can, with counts, and a card a Waiting tap moves across stays listed until the filter changes;
  // fails_when=a card lands under the wrong option, a count is off, or the tapped row vanishes; why_new=user asked
  // (2026-11-20) for a way to find Gold cards that still need copies; seam=none; no_claim=the pull step (PacksView.test.tsx)
  it('splits Gold cards into Needs copies and All copies waiting, keeping a card tapped across', () => {
    const s = defaultState();
    // A2 (13) with A5 (16) as Max: 3 copies to go.
    s.cards = [
      { id: 'scorpion', name: 'Scorpion', rarityId: 'diamond', fusion: 4, guest: false },
      { id: 'kenshi', name: 'Kenshi, Elder God', rarityId: 'gold', fusion: 13, maxLevel: 16, waiting: 2, guest: false },
      { id: 'liu', name: 'Liu Kang, Fire God', rarityId: 'gold', fusion: 13, maxLevel: 16, waiting: 3, guest: false },
    ];
    localStorage.setItem('mkmax:v1', JSON.stringify(s));
    render(
      <StoreProvider>
        <PlanProvider>
          <CardsView sub="cards" onSub={() => {}} />
        </PlanProvider>
      </StoreProvider>,
    );
    const filter = screen.getByRole('combobox', { name: 'Filter by owned' });
    fireEvent.change(screen.getByDisplayValue(/^All rarities/), { target: { value: 'gold' } });
    expect(within(filter).getByRole('option', { name: 'Needs copies (1)' })).toBeTruthy();
    expect(within(filter).getByRole('option', { name: 'All copies waiting (1)' })).toBeTruthy();
    fireEvent.change(filter, { target: { value: 'needs' } });
    expect(screen.getByText('Kenshi, Elder God')).toBeTruthy();
    expect(screen.queryByText('Liu Kang, Fire God')).toBeNull();
    expect(screen.queryByText('Scorpion')).toBeNull();
    // One more waiting copy fills Kenshi, but he stays listed so the tap can be taken back.
    fireEvent.click(screen.getByRole('button', { name: 'One more copy waiting' }));
    expect(screen.getByText('Kenshi, Elder God')).toBeTruthy();
    expect(screen.getByText('all copies waiting')).toBeTruthy();
    fireEvent.change(filter, { target: { value: 'waiting' } });
    expect(screen.getByText('Kenshi, Elder God')).toBeTruthy();
    expect(screen.getByText('Liu Kang, Fire God')).toBeTruthy();
    expect(within(filter).getByRole('option', { name: 'Needs copies (0)' })).toBeTruthy();
    // Extended by /ship test coverage audit on 2026-11-20
    // Value: protects=a card whose Max is changed under All copies waiting stays listed (and counted there) though it now
    // needs copies, until the filter changes; fails_when=CapSelect's onChange drops keepListed, so raising Liu Kang's Max
    // to A10 takes his row away mid-edit with no Undo; why_new=only the Waiting stepper's keepListed was tested; seam=none;
    // no_claim=Goal, No kards and Ascend (no change they make moves a listed card between these options)
    let liu: HTMLElement | null = screen.getByText('Liu Kang, Fire God');
    while (liu && !within(liu).queryByRole('button', { name: 'Delete' })) liu = liu.parentElement;
    fireEvent.change(within(liu!).getByDisplayValue('A5 (Stage I)'), { target: { value: '21' } });
    expect(JSON.parse(localStorage.getItem('mkmax:v1')!).cards.find((c: { id: string }) => c.id === 'liu').maxLevel ?? null).toBeNull();
    expect(screen.getByText('Liu Kang, Fire God')).toBeTruthy();
    expect([...(filter as HTMLSelectElement).options].slice(3).map((o) => o.textContent)).toEqual(['Needs copies (1)', 'All copies waiting (2)']);
    fireEvent.change(filter, { target: { value: 'needs' } });
    expect([screen.queryByText('Liu Kang, Fire God') != null, screen.queryByText('Kenshi, Elder God')]).toEqual([true, null]);
  });

  // Generated by /ship test coverage audit on 2026-11-20
  // Value: protects=the Cards page still draws, and Needs copies doesn't count it, when a card with copies waiting sits
  // under a rarity a sync removed (such cards are hidden everywhere); fails_when=inOwned drops its missing-rule guard, so
  // allCopiesWaiting reads the removed rarity and the whole page throws, or the hidden card is counted under Needs copies;
  // why_new=the copies filter test has every card's rarity; seam=none, the save as a sync would leave it;
  // no_claim=the other filters' counts for hidden cards (unchanged by this change)
  it('counts no hidden card under the copies options when a sync removed its rarity', () => {
    const s = defaultState();
    s.rarities = s.rarities.filter((r) => r.id !== 'gold');
    s.cards = [
      { id: 'scorpion', name: 'Scorpion', rarityId: 'diamond', fusion: 4, guest: false },
      { id: 'kenshi', name: 'Kenshi, Elder God', rarityId: 'gold', fusion: 13, maxLevel: 16, waiting: 2, guest: false },
    ];
    localStorage.setItem('mkmax:v1', JSON.stringify(s));
    render(
      <StoreProvider>
        <PlanProvider>
          <CardsView sub="cards" onSub={() => {}} />
        </PlanProvider>
      </StoreProvider>,
    );
    const filter = screen.getByRole('combobox', { name: 'Filter by owned' }) as HTMLSelectElement;
    expect([...filter.options].slice(3).map((o) => o.textContent)).toEqual(['Needs copies (1)', 'All copies waiting (0)']);
    fireEvent.change(filter, { target: { value: 'needs' } });
    expect(screen.queryAllByTitle('Tap to rename').map((e) => e.textContent)).toEqual(['Scorpion']);
  });
});

describe('Cards: taps on a screen a sync has changed', () => {
  let update!: ReturnType<typeof useStore>['update'];
  function renderCards(fusion: number, kards: number) {
    const s = defaultState();
    s.rarities.find((r) => r.id === 'diamond')!.fusionUpKards = kards;
    s.cards = [{ id: 'scorpion', name: 'Scorpion', rarityId: 'diamond', fusion, guest: false }];
    localStorage.setItem('mkmax:v1', JSON.stringify(s));
    render(
      <StoreProvider>
        <PlanProvider>
          <Grab onRender={(store) => (update = store.update)} />
          <CardsView sub="cards" onSub={() => {}} />
        </PlanProvider>
      </StoreProvider>,
    );
    return vi.spyOn(SyncLoop.prototype, 'nextStamp');
  }
  const saved = () => JSON.parse(localStorage.getItem('mkmax:v1')!);

  // Regression: /ship review of clock-and-gear-taps — a fuse tap after a sync used a different step than the button showed
  // Found by /ship on 2026-10-13
  // Value: protects=Use N kards fuses nothing when a sync moved the card to a step that costs more; fails_when=the button
  // doesn't pass the cost it showed, so a dearer step is fused and the Undo label gives the wrong count; why_new=review
  // (Red Team); seam=SyncLoop.nextStamp spied, a grabbed update stands in for the sync; no_claim=a real sync
  it('fuses nothing when a sync moved the card to a dearer step', () => {
    const stamps = renderCards(4, 1);
    const use = screen.getByRole('button', { name: 'Use 1 kard' });
    act(() => {
      update((d) => {
        d.cards[0].fusion = 5;
        d.rarities.find((r) => r.id === 'diamond')!.fusionUpKards = 5;
      });
      use.click();
    });
    expect([saved().cards[0].fusion, saved().rarities.find((r: { id: string }) => r.id === 'diamond').fusionUpKards]).toEqual([5, 5]);
    expect(stamps).toHaveBeenCalledTimes(1);
  });

  // Generated by /ship test coverage audit on 2026-10-13
  // Value: protects=Use N kards fuses nothing when a sync already made that step and the next costs the same; fails_when=
  // the button stops passing the level it showed, so the tap fuses a second level and spends the kards twice; why_new=
  // engine.test.ts covers fuseWithKards' level check, and the test above only a dearer step; seam=SyncLoop.nextStamp
  // spied, a grabbed update stands in for the sync; no_claim=a real sync, Plan's Use button
  it('fuses nothing when a sync already made the step and the next costs the same', () => {
    const stamps = renderCards(4, 10);
    const use = screen.getByRole('button', { name: 'Use 1 kard' });
    act(() => {
      update((d) => {
        const diamond = d.rarities.find((r) => r.id === 'diamond')!;
        d.cards[0].fusion = 5;
        diamond.fusionUpKards = 9;
        diamond.kardsPerLevel[4] = 1; // the next step costs the same 1 kard
      });
      use.click();
    });
    expect([saved().cards[0].fusion, saved().rarities.find((r: { id: string }) => r.id === 'diamond').fusionUpKards]).toEqual([5, 9]);
    expect(stamps).toHaveBeenCalledTimes(1); // the sync stand-in only
  });

  // Value: protects=Delete on a card a sync removed saves nothing and offers no Undo; fails_when=the filter that finds
  // nothing still stamps the save; why_new=review (Red Team); seam=SyncLoop.nextStamp spied, a grabbed update stands in
  // for the sync; no_claim=the other edits on the card, which use the same check
  it('saves nothing for Delete on a card a sync removed', () => {
    const stamps = renderCards(4, 0);
    act(() => screen.getByRole('button', { name: 'Delete' }).click());
    stamps.mockClear();
    const confirm = screen.getByRole('button', { name: 'Tap again to confirm' });
    act(() => {
      update((d) => void (d.cards = []));
      confirm.click();
    });
    expect(stamps).toHaveBeenCalledTimes(1);
  });
});

describe('Cards: levels and Add card on a screen a sync has changed', () => {
  let update!: ReturnType<typeof useStore>['update'];
  let lastUndo: ReturnType<typeof useStore>['lastUndo'] = null;
  let undo!: ReturnType<typeof useStore>['undo'];
  function renderWith(cards: ReturnType<typeof defaultState>['cards'], sub: 'cards' | 'towers' = 'cards', tweak?: (s: ReturnType<typeof defaultState>) => void) {
    const s = defaultState();
    s.cards = cards;
    tweak?.(s);
    localStorage.setItem('mkmax:v1', JSON.stringify(s));
    render(
      <StoreProvider>
        <PlanProvider>
          <Grab
            onRender={(store) => {
              update = store.update;
              lastUndo = store.lastUndo;
              undo = store.undo;
            }}
          />
          <CardsView sub={sub} onSub={() => {}} />
        </PlanProvider>
      </StoreProvider>,
    );
    return vi.spyOn(SyncLoop.prototype, 'nextStamp');
  }
  const saved = () => JSON.parse(localStorage.getItem('mkmax:v1')!);

  // Regression: /ship review of stale-screens-and-schedule — a level tap saved the shown level ± 1 over a newer one
  // Found by /ship on 2026-10-13
  // Value: protects=+ and − on a card save nothing when a sync already moved its level, on Cards and on Tower gear;
  // fails_when=the tap saves the level on screen ± 1, so a sync's F5 becomes F4 and that lost level syncs; why_new=review
  // (Red Team); seam=SyncLoop.nextStamp spied, a grabbed update stands in for the sync; no_claim=a real sync
  it('saves nothing for a level tap after a sync moved the card, on Cards and on Tower gear', () => {
    const stamps = renderWith([{ id: 'scorpion', name: 'Scorpion', rarityId: 'diamond', fusion: 3, guest: false }]);
    const raise = screen.getByRole('button', { name: 'Raise level' });
    act(() => {
      update((d) => void (d.cards[0].fusion = 5));
      raise.click();
    });
    const lower = screen.getByRole('button', { name: 'Lower level' });
    act(() => {
      update((d) => void (d.cards[0].fusion = 1));
      lower.click();
    });
    expect(saved().cards[0].fusion).toBe(1);
    expect(stamps).toHaveBeenCalledTimes(2); // the two sync stand-ins only
    cleanup();
    localStorage.clear();
    vi.restoreAllMocks();

    const towerStamps = renderWith([{ id: 'kori', name: 'Kori Blade', rarityId: 'epic', fusion: 1, guest: false, source: 'tower', sourceNote: 'Lin Kuei Tower' }], 'towers');
    const towerRaise = screen.getByRole('button', { name: 'Raise level' });
    act(() => {
      update((d) => void (d.cards[0].fusion = 2));
      towerRaise.click();
    });
    expect(saved().cards[0].fusion).toBe(2);
    expect(towerStamps).toHaveBeenCalledTimes(1);
    // A tap on the level shown still steps it (Epic gear is tracked to F3, so this stays below its goal).
    act(() => screen.getByRole('button', { name: 'Raise level' }).click());
    expect(saved().cards[0].fusion).toBe(3);
  });

  // Value: protects=Add card saves nothing when a sync removed the rarity picked on screen, and keeps the typed name;
  // fails_when=the card is saved under the removed rarity, where it's hidden on every device and can't be deleted;
  // why_new=review (Red Team); seam=SyncLoop.nextStamp spied, a grabbed update stands in for the sync; no_claim=a real sync
  it('saves nothing for Add card when a sync removed its rarity', () => {
    const stamps = renderWith([]);
    const name = screen.getByPlaceholderText('e.g. Sub-Zero, Klassic (name, variant)') as HTMLInputElement;
    fireEvent.change(name, { target: { value: 'Raiden, Dark' } });
    const add = screen.getByRole('button', { name: 'Add' });
    act(() => {
      update((d) => void (d.rarities = d.rarities.filter((r) => r.id !== 'diamond')));
      add.click();
    });
    expect(saved().cards).toEqual([]);
    expect(stamps).toHaveBeenCalledTimes(1);
    expect(name.value).toBe('Raiden, Dark');
  });

  // Regression: /ship review of stale-screens-and-schedule — Add card did nothing at all once a sync removed its rarity
  // Found by /ship on 2026-10-13
  // Value: protects=after a sync removes the picked rarity and the form shows the first rarity, Add saves the card under
  // the rarity shown; fails_when=Add keeps the removed rarity and silently saves nothing on every tap; why_new=review
  // (Red Team, pass 2); seam=a grabbed update stands in for the sync; no_claim=a real sync
  it('adds under the rarity shown once a sync removed the one picked', () => {
    renderWith([]);
    fireEvent.change(screen.getByPlaceholderText('e.g. Sub-Zero, Klassic (name, variant)'), { target: { value: 'Raiden, Dark' } });
    act(() => update((d) => void (d.rarities = d.rarities.filter((r) => r.id !== 'diamond'))));
    act(() => screen.getByRole('button', { name: 'Add' }).click());
    expect(saved().cards.map((c: { name: string; rarityId: string }) => [c.name, c.rarityId])).toEqual([['Raiden, Dark', saved().rarities[0].id]]);
  });

  // Regression: /ship review of stale-screens-and-schedule — the fallback Add kept the removed rarity's level, goal and cap
  // Found by /ship on 2026-10-13
  // Value: protects=after a sync removes the picked rarity, Add saves the card as the form shows it under the first rarity:
  // not owned, no goal or cap of its own; fails_when=the old rarity's level carries over, so a Gold A2 is saved at the
  // first rarity's max and deleted at once as maxed; why_new=review (Red Team, pass 3); seam=a grabbed update stands in
  // for the sync; no_claim=a real sync
  it("doesn't carry the removed rarity's level, goal or cap into the rarity shown", () => {
    renderWith([]);
    const form = within(screen.getByRole('heading', { name: 'Add card' }).closest('section')!);
    fireEvent.change(form.getByPlaceholderText('e.g. Sub-Zero, Klassic (name, variant)'), { target: { value: 'Kitana, Klassic' } });
    fireEvent.change(form.getByLabelText('Rarity'), { target: { value: 'gold' } });
    fireEvent.change(form.getByLabelText('Current level'), { target: { value: '13' } });
    act(() => update((d) => void (d.rarities = d.rarities.filter((r) => r.id !== 'gold'))));
    act(() => form.getByRole('button', { name: 'Add' }).click());
    const card = saved().cards[0];
    expect([card?.name, card?.rarityId, card?.fusion, card?.goal, card?.maxLevel ?? null]).toEqual(['Kitana, Klassic', saved().rarities[0].id, 0, undefined, null]);
  });

  // Regression: /ship review of stale-screens-and-schedule — a gear Goal carried over to a character picked after it
  // Found by /ship on 2026-10-14
  // Value: protects=picking a character rarity after setting a gear Goal saves the character with no goal of its own, so
  // it's tracked to max; fails_when=the Rarity box keeps the Goal, so the character is saved with the F3 goal and is
  // deleted at once as maxed, or planned only to F3; why_new=review (Red Team): the test above changes rarity by sync,
  // not by a pick; seam=none, the screen as a user taps it; no_claim=a rarity whose kind a sync changed
  it("doesn't save a gear Goal on a character picked after it", () => {
    // Epic gear tracked to Max, so its Goal box offers F3 as a choice for this piece.
    renderWith([], 'cards', (s) => void (s.rarities.find((r) => r.id === 'epic')!.goal = 'max'));
    const form = within(screen.getByRole('heading', { name: 'Add card' }).closest('section')!);
    fireEvent.change(form.getByPlaceholderText('e.g. Sub-Zero, Klassic (name, variant)'), { target: { value: 'Kitana, Klassic' } });
    fireEvent.change(form.getByLabelText('Rarity'), { target: { value: 'epic' } });
    fireEvent.change(form.getByLabelText('Goal'), { target: { value: 'threshold' } });
    fireEvent.change(form.getByLabelText('Rarity'), { target: { value: 'diamond' } });
    act(() => form.getByRole('button', { name: 'Add' }).click());
    const card = saved().cards[0];
    expect([card?.name, card?.rarityId, card?.goal]).toEqual(['Kitana, Klassic', 'diamond', undefined]);
  });

  // Generated by /ship review fixes on 2026-10-13
  // Value: protects=once a sync removes the picked rarity, the form shows the first rarity not owned at its own Goal,
  // with its threshold note, and Add saves just that; fails_when=the boxes keep the removed rarity's level and Goal, so
  // the form shows one card and Add saves another; why_new=the test above checks what Add saves, not what the form
  // shows; seam=a grabbed update stands in for the sync; no_claim=a real sync, the Cap box (only Gold has one, so a
  // fallback between two rarities with caps can't be set up from the built-in ones)
  it('shows the first rarity at its defaults once a sync removed the one picked, and Add saves what it shows', () => {
    // Diamond and Gold removed in Settings earlier, so the first rarity is Epic gear, which has a Goal box.
    renderWith([], 'cards', (s) => void (s.rarities = s.rarities.filter((r) => r.id !== 'diamond' && r.id !== 'gold')));
    const form = within(screen.getByRole('heading', { name: 'Add card' }).closest('section')!);
    fireEvent.change(form.getByPlaceholderText('e.g. Sub-Zero, Klassic (name, variant)'), { target: { value: 'Lin Kuei Gloves' } });
    fireEvent.change(form.getByLabelText('Rarity'), { target: { value: 'rare' } });
    fireEvent.change(form.getByLabelText('Current level'), { target: { value: '3' } });
    fireEvent.change(form.getByLabelText('Goal'), { target: { value: 'max' } });
    expect(form.queryByText(/is tracked only until F3/)).toBeNull();
    act(() => update((d) => void (d.rarities = d.rarities.filter((r) => r.id !== 'rare'))));
    const value = (label: string) => (form.getByLabelText(label) as HTMLSelectElement).value;
    expect([value('Rarity'), value('Current level'), value('Goal')]).toEqual(['epic', '0', 'threshold']);
    expect((form.getByLabelText('Current level') as HTMLSelectElement).selectedOptions[0].textContent).toBe('Not owned');
    expect(form.getByText('Epic Equip is tracked only until F3. After that, your Fusion Up Kards can max it.')).toBeTruthy();
    act(() => form.getByRole('button', { name: 'Add' }).click());
    const card = saved().cards[0];
    expect([card?.name, card?.rarityId, card?.fusion, card?.goal, card?.maxLevel ?? null]).toEqual(['Lin Kuei Gloves', 'epic', 0, undefined, null]);
  });

  // Generated by /ship test coverage audit on 2026-10-13
  // Value: protects=after a sync removed Add card's picked rarity, a level picked in Current level sticks and Add saves
  // it; fails_when=the level box writes over the draft with the removed rarity, so every pick snaps back to not owned;
  // why_new=the fallback tests above pick levels before the sync, never after; seam=a grabbed update stands in for the
  // sync; no_claim=a real sync, the other boxes (they share the same draft write)
  it('takes a level picked after a sync removed the rarity picked, and Add saves it', () => {
    renderWith([]);
    const form = within(screen.getByRole('heading', { name: 'Add card' }).closest('section')!);
    fireEvent.change(form.getByPlaceholderText('e.g. Sub-Zero, Klassic (name, variant)'), { target: { value: 'Raiden, Dark' } });
    fireEvent.change(form.getByLabelText('Rarity'), { target: { value: 'gold' } });
    act(() => update((d) => void (d.rarities = d.rarities.filter((r) => r.id !== 'gold'))));
    fireEvent.change(form.getByLabelText('Current level'), { target: { value: '4' } }); // F3 under Diamond, now shown
    expect([(form.getByLabelText('Rarity') as HTMLSelectElement).value, (form.getByLabelText('Current level') as HTMLSelectElement).value]).toEqual(['diamond', '4']);
    act(() => form.getByRole('button', { name: 'Add' }).click());
    expect(saved().cards.map((c: { name: string; rarityId: string; fusion: number }) => [c.name, c.rarityId, c.fusion])).toEqual([['Raiden, Dark', 'diamond', 4]]);
  });

  // Generated by /ship test coverage audit on 2026-10-13
  // Value: protects=Add card picked at a level a sync has since taken off the rarity saves the card as not owned, kept;
  // fails_when=the level-past-max check in add() goes, so the card is saved past max and deleted at once as maxed;
  // why_new=the Add tests above cover a removed rarity, not one whose steps a sync cut; seam=a grabbed update stands in
  // for the sync; no_claim=a real sync
  it('saves a card as not owned when a sync cut the rarity below the level picked', () => {
    renderWith([]);
    const form = within(screen.getByRole('heading', { name: 'Add card' }).closest('section')!);
    fireEvent.change(form.getByPlaceholderText('e.g. Sub-Zero, Klassic (name, variant)'), { target: { value: 'Raiden, Dark' } });
    fireEvent.change(form.getByLabelText('Current level'), { target: { value: '8' } });
    const add = form.getByRole('button', { name: 'Add' });
    act(() => {
      // Diamond now goes up to F2 only: F7, picked on screen, isn't a level it has.
      update((d) => void (d.rarities.find((r) => r.id === 'diamond')!.dupesPerLevel = [1, 1]));
      add.click();
    });
    expect(saved().cards.map((c: { name: string; rarityId: string; fusion: number }) => [c.name, c.rarityId, c.fusion])).toEqual([['Raiden, Dark', 'diamond', 0]]);
  });

  // Generated by /ship test coverage audit on 2026-10-13
  // Value: protects=Add card's guest flag and tower source come from the rarity as it is at the tap, not as drawn;
  // fails_when=add() reads the kind or Has guest cards from the screen, saving tower gear as a character or a guest flag;
  // why_new=the Add tests above change a rarity's existence or steps, never its kind or guests; seam=none; no_claim=a real sync
  // Extended by /ship test coverage audit on 2026-10-14 (the Goal picked for the gear)
  // Value: protects=a Goal picked for gear isn't saved on a card a sync made a character tracked to Max before the tap, so
  // it takes its rarity's; fails_when=add() keeps the form's Goal for such a character, a hidden override no Goal box
  // shows; why_new=the Goal reset on a Rarity pick covers picks, not a kind a sync changed; seam=a grabbed update stands
  // in for the sync; no_claim=a real sync
  it("saves Add card's guest flag, tower source and Goal from the rarity as a sync left it", () => {
    renderWith([]);
    const form = within(screen.getByRole('heading', { name: 'Add card' }).closest('section')!);
    const name = form.getByPlaceholderText('e.g. Sub-Zero, Klassic (name, variant)');
    fireEvent.change(name, { target: { value: 'Raiden, Dark' } });
    fireEvent.click(form.getByRole('checkbox', { name: 'Guest card' }));
    const add = form.getByRole('button', { name: 'Add' });
    act(() => {
      // Has guest cards turned off on another device after the form was drawn with it on.
      update((d) => void (d.rarities.find((r) => r.id === 'diamond')!.hasGuests = false));
      add.click();
    });

    fireEvent.change(name, { target: { value: 'Kori Blade' } });
    fireEvent.change(form.getByLabelText('Rarity'), { target: { value: 'epic' } });
    fireEvent.change(form.getByLabelText('Source'), { target: { value: 'tower' } });
    fireEvent.change(form.getByPlaceholderText('e.g. Lin Kuei Tower'), { target: { value: 'Lin Kuei Tower' } });
    fireEvent.change(form.getByLabelText('Goal'), { target: { value: 'max' } });
    const addGear = form.getByRole('button', { name: 'Add' });
    act(() => {
      // Epic made a character rarity tracked to Max on another device: a character tagged as tower gear would drop out
      // of the plan, and one with the gear's Goal would carry a goal no Goal box shows.
      update((d) => void Object.assign(d.rarities.find((r) => r.id === 'epic')!, { kind: 'character', goal: 'max' }));
      addGear.click();
    });
    const cards = saved().cards.map((c: { name: string; guest: boolean; source?: string; sourceNote?: string; goal?: string }) => [c.name, c.guest, c.source ?? null, c.sourceNote ?? null, c.goal ?? null]);
    expect(cards).toEqual([
      ['Raiden, Dark', false, null, null, null],
      ['Kori Blade', false, null, null, null],
    ]);
  });

  // Generated by /ship test coverage audit on 2026-10-13
  // Value: protects=tapping a kept card's "site says" chip after a sync already asked again saves nothing and offers no
  // Undo; fails_when=askRarityAgain's already-asked check goes, so the tap stamps and syncs a change that never happened;
  // why_new=no test taps the chip on a stale screen; seam=a grabbed update stands in for the sync, SyncLoop.nextStamp
  // spied; no_claim=a real sync, the catalog's rarity check
  it('saves nothing for the "site says" chip when a sync already asked again', () => {
    const stamps = renderWith([{ id: 'raiden', name: 'Raiden, Dark', rarityId: 'gold', keptRarity: 'diamond', fusion: 2, guest: false }]);
    const chip = screen.getByRole('button', { name: 'site says Diamond' });
    act(() => {
      update((d) => void delete d.cards[0].keptRarity);
      chip.click();
    });
    expect(saved().cards[0].keptRarity).toBeUndefined();
    expect(stamps).toHaveBeenCalledTimes(1); // the sync stand-in only
  });

  // Generated by /ship test coverage audit on 2026-10-13
  // Value: protects=an edit on a card a sync removed (its Guest box) saves nothing; fails_when=patch() finds no card but
  // still lets update stamp and sync the save; why_new=Delete has this test, the shared patch() for Goal, Cap, Guest,
  // Source and Image doesn't; seam=a grabbed update stands in for the sync, SyncLoop.nextStamp spied; no_claim=a real sync
  it('saves nothing for an edit on a card a sync removed', () => {
    const stamps = renderWith([{ id: 'scorpion', name: 'Scorpion', rarityId: 'diamond', fusion: 3, guest: false }]);
    const guest = screen.getByRole('checkbox', { name: 'Guest' });
    act(() => {
      update((d) => void (d.cards = []));
      guest.click();
    });
    expect(saved().cards).toEqual([]);
    expect(stamps).toHaveBeenCalledTimes(1); // the sync stand-in only
  });

  /** Paste a list… opened under Add card, with the lines typed in; returns its add button. */
  function pasteList(lines: string) {
    const form = within(screen.getByRole('heading', { name: 'Add card' }).closest('section')!);
    fireEvent.click(form.getByRole('button', { name: 'Paste a list…' }));
    fireEvent.change(document.querySelector('textarea')!, { target: { value: lines } });
    return form.getByRole('button', { name: /^Add \d+$/ });
  }

  // Generated by /ship review fixes on 2026-10-13
  // Value: protects=Paste a list saves nothing when a sync removed the rarity its plain-name lines go under; fails_when=
  // the cards are saved under the removed rarity, hidden on every device with no way to delete them; why_new=Add card has
  // this test, the pasted list had none; seam=a grabbed update stands in for the sync, SyncLoop.nextStamp spied;
  // no_claim=a real sync, rarity headings in the list
  it('saves nothing for a pasted list when a sync removed its rarity', () => {
    const stamps = renderWith([]);
    const add = pasteList('Jade, Lizard');
    act(() => {
      update((d) => void (d.rarities = d.rarities.filter((r) => r.id !== 'diamond')));
      add.click();
    });
    expect(saved().cards).toEqual([]);
    expect(stamps).toHaveBeenCalledTimes(1); // the sync stand-in only
  });

  // Generated by /ship review fixes on 2026-10-13
  // Value: protects=plain-name lines pasted in a box opened after a sync removed Add card's picked rarity go under the
  // rarity the form shows (the first); fails_when=the list still reads them as the removed rarity, so they're skipped;
  // why_new=the Add card fallback tests don't cover the pasted list; seam=a grabbed update stands in for the sync;
  // no_claim=a real sync
  it('pastes plain names under the rarity shown once a sync removed the one picked', () => {
    renderWith([]);
    act(() => update((d) => void (d.rarities = d.rarities.filter((r) => r.id !== 'diamond'))));
    const add = pasteList('Jade, Lizard');
    act(() => add.click());
    expect(saved().cards.map((c: { name: string; rarityId: string }) => [c.name, c.rarityId])).toEqual([['Jade, Lizard', saved().rarities[0].id]]);
  });

  // Generated by /ship test coverage audit on 2026-10-13
  // Value: protects=a pasted line at a level a sync has since taken off its rarity is saved as not owned;
  // fails_when=the level-past-max check in addAll goes, so the card is saved past max and deleted at once as maxed;
  // why_new=Add card has this test, the pasted list had none; seam=a grabbed update stands in for the sync;
  // no_claim=a real sync
  it('saves a pasted card as not owned when a sync cut the rarity below the level typed', () => {
    renderWith([]);
    const add = pasteList('Jade, Lizard - Diamond - F7');
    act(() => {
      // Diamond now goes up to F2 only: F7, typed in the list, isn't a level it has.
      update((d) => void (d.rarities.find((r) => r.id === 'diamond')!.dupesPerLevel = [1, 1]));
      add.click();
    });
    expect(saved().cards.map((c: { name: string; rarityId: string; fusion: number }) => [c.name, c.rarityId, c.fusion])).toEqual([['Jade, Lizard', 'diamond', 0]]);
  });

  // Generated on 2026-10-22 (/ship review, Tower dropdown)
  // Value: protects=a pasted tower line another device already applied, in the Tower list's spelling, just before Add saves
  // and stamps nothing; fails_when=the sync guard compares tower names letter for letter, so the line counts as an update
  // that changes nothing; why_new=review (Red Team); seam=a grabbed update stands in for the sync, SyncLoop.nextStamp spied;
  // no_claim=a real sync
  it("saves nothing for a pasted tower a sync already gave the card in the list's spelling", () => {
    const stamps = renderWith([
      { id: 'kori', name: 'Kori Blade', rarityId: 'epic', fusion: 1, guest: false },
      { id: 'fan', name: 'Frost Fan', rarityId: 'epic', fusion: 1, guest: false, source: 'tower', sourceNote: 'Lin Kuei Tower' },
    ]);
    const form = within(screen.getByRole('heading', { name: 'Add card' }).closest('section')!);
    fireEvent.click(form.getByRole('button', { name: 'Paste a list…' }));
    fireEvent.change(document.querySelector('textarea')!, { target: { value: 'Kori Blade - Epic - lin kuei tower' } });
    const apply = form.getByRole('button', { name: 'update 1' });
    act(() => {
      update((d) => void Object.assign(d.cards.find((c) => c.id === 'kori')!, { source: 'tower', sourceNote: 'Lin Kuei Tower' }));
      apply.click();
    });
    expect([saved().cards.find((c: { id: string }) => c.id === 'kori').sourceNote, lastUndo, stamps.mock.calls.length]).toEqual(['Lin Kuei Tower', null, 1]);
  });

  // Regression: /ship review of stale-screens-and-schedule — a pasted card a sync added just before Add went in twice
  // Found by /ship on 2026-10-14
  // Value: protects=Paste a list's Add skips a card a sync added after the list was read, and saves nothing for it;
  // fails_when=the list as drawn is trusted, so the same card is saved twice; why_new=review (adversarial);
  // seam=a grabbed update stands in for the sync, SyncLoop.nextStamp spied; no_claim=a real sync
  it("doesn't add a pasted card twice when a sync added it just before Add", () => {
    const stamps = renderWith([]);
    const add = pasteList('Jade, Lizard');
    act(() => {
      update((d) => void d.cards.push({ id: 'jade', name: 'Jade, Lizard', rarityId: 'diamond', fusion: 0, guest: false }));
      add.click();
    });
    expect(saved().cards.map((c: { id: string }) => c.id)).toEqual(['jade']);
    expect(stamps).toHaveBeenCalledTimes(1); // the sync stand-in only
  });

  // Generated by /ship test coverage audit on 2026-10-18
  // Value: protects=Paste a list's Add saves nothing for a card a sync put on the Maxed record after the list was read
  // (pasted as not owned), and keeps the text; fails_when=the !onMaxedRecord filter inside addAll's update goes, so the
  // list as drawn is trusted and a maxed card is listed again as one to start; why_new=the Maxed record tests only paste
  // against a record that was there from the start; seam=a grabbed update stands in for the sync, SyncLoop.nextStamp
  // spied; no_claim=a real sync
  it('saves nothing for a pasted card a sync put on the Maxed record just before Add', () => {
    const stamps = renderWith([]);
    const add = pasteList('Jade, Lizard - Diamond');
    act(() => {
      update((d) => void (d.maxed ??= []).push({ name: 'Jade, Lizard', rarityId: 'diamond' }));
      add.click();
    });
    expect([saved().cards, stamps.mock.calls.length]).toEqual([[], 1]); // the sync stand-in only
    expect(document.querySelector('textarea')!.value).toBe('Jade, Lizard - Diamond');
  });

  // Generated by /ship review fixes on 2026-10-14
  // Value: protects=a pasted list where a sync added one card meanwhile still saves the others, names only them in Undo,
  // and keeps the box with the synced line listed as skipped; fails_when=Add gives up on the whole list once any card
  // exists; why_new=review (testing): the test above has every card skipped; seam=a grabbed update stands in for the
  // sync, SyncLoop.nextStamp spied; no_claim=a real sync
  it('adds the rest of a pasted list when a sync added one of its cards just before Add', () => {
    const stamps = renderWith([]);
    const add = pasteList('Jade, Lizard\nKitana');
    act(() => {
      update((d) => void d.cards.push({ id: 'jade', name: 'Jade, Lizard', rarityId: 'diamond', fusion: 0, guest: false }));
      add.click();
    });
    const cards = saved().cards.map((c: { id: string; name: string }) => [c.id === 'jade' ? 'jade' : 'new', c.name]);
    expect(cards).toEqual([['jade', 'Jade, Lizard'], ['new', 'Kitana']]);
    expect(lastUndo?.label).toBe('Added 1 card');
    expect(stamps).toHaveBeenCalledTimes(2); // the sync stand-in, then the Add
    expect(document.querySelector('textarea')).not.toBeNull();
    expect(screen.queryByText(/skipping 1 already listed \(Jade, Lizard\)/)).not.toBeNull();
  });

  // Generated by /ship review fixes on 2026-10-13
  // Value: protects=a pasted list with lines a sync left nowhere to go keeps its text, box and the lines skipped, names
  // only what it added in Undo, and Done clears it; fails_when=the box clears and closes after
  // any add (losing the lines), the lines move to another rarity, or Undo says "Added 1 cards"; why_new=the paste tests
  // above cover a list added in full or not at all; seam=a grabbed update stands in for the sync; no_claim=a real sync,
  // update lines for removed cards
  it('keeps the lines a sync left nowhere to go, and Done clears them', () => {
    renderWith([]);
    const form = within(screen.getByRole('heading', { name: 'Add card' }).closest('section')!);
    const lines = 'Jade, Lizard\nKori Blade - Epic - F2';
    const add = pasteList(lines);
    act(() => {
      update((d) => void (d.rarities = d.rarities.filter((r) => r.id !== 'diamond')));
      add.click();
    });
    const cards = () => saved().cards.map((c: { name: string; rarityId: string; fusion: number }) => [c.name, c.rarityId, c.fusion]);
    expect(cards()).toEqual([['Kori Blade', 'epic', 3]]);
    expect(lastUndo?.label).toBe('Added 1 card');
    expect(document.querySelector('textarea')?.value).toBe(lines);
    // The line left was typed under Diamond, which is gone, so it stays skipped rather than moving to the rarity shown.
    expect(form.queryByText('Skipped "Jade, Lizard": its rarity has since been removed.')).not.toBeNull();
    expect(form.queryByText(/^Nothing left to add\./)).not.toBeNull();
    act(() => form.getByRole('button', { name: 'Done' }).click());
    expect(cards()).toEqual([['Kori Blade', 'epic', 3]]);
    expect(document.querySelector('textarea')).toBeNull();
    fireEvent.click(form.getByRole('button', { name: 'Paste a list…' }));
    expect(document.querySelector('textarea')?.value).toBe('');
  });

  // Generated by /ship review fixes on 2026-10-13
  // Value: protects=a rarity heading typed in Paste a list still matches its rarity after a sync renames it while the
  // box is open; fails_when=the list forgets the old name, so "Gold" becomes a card under the start rarity and Jade
  // goes there too; why_new=the paste tests above remove rarities, none renames one; seam=a grabbed update stands in
  // for the sync; no_claim=a real sync, a rarity named after " - "
  it('still reads a heading as its rarity after a sync renames it while the box is open', () => {
    renderWith([]);
    const form = within(screen.getByRole('heading', { name: 'Add card' }).closest('section')!);
    pasteList('Gold\nJade, Lizard');
    act(() => update((d) => void (d.rarities.find((r) => r.id === 'gold')!.label = 'Gold Character')));
    const add = form.getByRole('button', { name: /^Add (\d|cards)/ });
    expect([add.textContent, form.queryByText(/New: .*Diamond/), form.queryByText('New: 1 Gold Character') != null]).toEqual(['Add 1', null, true]);
    act(() => add.click());
    expect(saved().cards.map((c: { name: string; rarityId: string }) => [c.name, c.rarityId])).toEqual([['Jade, Lizard', 'gold']]);
  });

  // Generated by /ship review fixes on 2026-10-13
  // Value: protects=plain names typed under the rarity picked in Add card stay skipped after a sync removes it and the
  // text is edited; fails_when=the start rarity follows the form to its first rarity, so Jade is added as Diamond;
  // why_new=the heading tests above don't cover the picked rarity, and the fallback test syncs before the box opens;
  // seam=a grabbed update stands in for the sync; no_claim=a real sync
  it('keeps skipping plain names typed under a picked rarity a sync removed, after the text is edited', () => {
    renderWith([]);
    const form = within(screen.getByRole('heading', { name: 'Add card' }).closest('section')!);
    fireEvent.change(form.getByLabelText('Rarity'), { target: { value: 'gold' } });
    const lines = 'Jade, Lizard\nKori Blade - Epic - F2';
    pasteList(lines);
    act(() => update((d) => void (d.rarities = d.rarities.filter((r) => r.id !== 'gold'))));
    fireEvent.change(document.querySelector('textarea')!, { target: { value: `${lines}\n` } });
    const add = form.getByRole('button', { name: /^Add (\d|cards)/ });
    expect([add.textContent, form.queryByText('Skipped "Jade, Lizard": its rarity has since been removed.') != null]).toEqual(['Add 1', true]);
    act(() => add.click());
    expect(saved().cards.map((c: { name: string; rarityId: string; fusion: number }) => [c.name, c.rarityId, c.fusion])).toEqual([['Kori Blade', 'epic', 3]]);
  });

  // Generated by /ship review fixes on 2026-10-13
  // Value: protects=a pasted list with a line it can't read keeps its box and text after Add, says nothing is left to
  // add, and Done clears and closes it; fails_when=the box closes once every readable line is in, losing the line to
  // fix; why_new=the keep-the-box tests above all involve a sync; seam=none, the screen as a user taps it; no_claim=
  // the parser's reasons (cardList.test.ts)
  it('keeps the box open after Add while a line it could not read is listed, and Done clears it', () => {
    renderWith([]);
    const form = within(screen.getByRole('heading', { name: 'Add card' }).closest('section')!);
    const lines = 'Kori Blade - Epic - F2\nKitana - Bogus';
    const add = pasteList(lines);
    act(() => add.click());
    expect(saved().cards.map((c: { name: string }) => c.name)).toEqual(['Kori Blade']);
    expect(document.querySelector('textarea')?.value).toBe(lines);
    expect(form.queryByText(/^Skipped "Kitana - Bogus":/)).not.toBeNull();
    expect(form.queryByText(/^Nothing left to add\./)).not.toBeNull();
    act(() => form.getByRole('button', { name: 'Done' }).click());
    expect(document.querySelector('textarea')).toBeNull();
    fireEvent.click(form.getByRole('button', { name: 'Paste a list…' }));
    expect(document.querySelector('textarea')?.value).toBe('');
  });

  // Generated by /ship review fixes on 2026-10-13
  // Value: protects=lines under a rarity heading a sync removed while the box is open are listed as skipped, not counted,
  // and not added; fails_when=the list reads the heading as a card and files its lines under the rarity before it, so Add
  // saves "Gold Kameo" and Jade as Diamond; why_new=the paste tests above remove the rarity the form picked, not one the
  // list names; seam=a grabbed update stands in for the sync; no_claim=a real sync, a rarity named after " - "
  it('skips the lines under a heading whose rarity a sync removed while the box was open', () => {
    renderWith([]);
    const form = within(screen.getByRole('heading', { name: 'Add card' }).closest('section')!);
    pasteList('Gold Kameo\nJade, Lizard\nKori Blade - Epic - F2');
    act(() => update((d) => void (d.rarities = d.rarities.filter((r) => r.id !== 'kameo-gold'))));
    const add = form.getByRole('button', { name: /^Add \d/ });
    expect([
      add.textContent,
      form.queryByText('New: 1 Epic Equip') != null,
      form.queryByText('Skipped "Jade, Lizard": its rarity has since been removed.') != null,
    ]).toEqual(['Add 1', true, true]);
    act(() => add.click());
    expect(saved().cards.map((c: { name: string; rarityId: string; fusion: number }) => [c.name, c.rarityId, c.fusion])).toEqual([['Kori Blade', 'epic', 3]]);
  });

  // Generated by /ship review fixes on 2026-10-13
  // Value: protects=a line skipped because a sync removed the rarity named after " - " is quoted as typed, details and
  // all; fails_when=the message quotes only the parsed name, so it no longer matches a line in the box;
  // why_new=the heading test's plain line reads the same either way; seam=a grabbed update stands in for the sync;
  // no_claim=a real sync
  it('quotes the whole line typed when a sync removed the rarity it names', () => {
    renderWith([]);
    const form = within(screen.getByRole('heading', { name: 'Add card' }).closest('section')!);
    pasteList('Kori Blade - Epic - F2');
    act(() => update((d) => void (d.rarities = d.rarities.filter((r) => r.id !== 'epic'))));
    expect(form.queryByText('Skipped "Kori Blade - Epic - F2": its rarity has since been removed.')).not.toBeNull();
  });

  // Generated by /ship test coverage audit on 2026-10-13
  // Value: protects=in a list mixing bad, update, repeated and new lines, a sync-removed line is quoted as the line it was;
  // fails_when=cardLines gets a line for a problem, update or repeat, so the skip quotes another line (or the box crashes);
  // why_new=the quote tests above paste lists of new cards only, where every line is a card and any order lines up;
  // seam=a grabbed update stands in for the sync; no_claim=a real sync, the parser's own reasons (cardList.test.ts)
  it('quotes the right line as skipped when the list also has bad, update and repeated lines', () => {
    renderWith([{ id: 'jade', name: 'Jade, Lizard', rarityId: 'diamond', fusion: 1, guest: false }]);
    const form = within(screen.getByRole('heading', { name: 'Add card' }).closest('section')!);
    fireEvent.click(form.getByRole('button', { name: 'Paste a list…' }));
    const lines = 'Kitana - Bogus\nKori Blade - Epic - F2\nKori Blade - Epic - F2\nJade, Lizard - Diamond - F3\nGold\nScorpion, Klassic';
    fireEvent.change(document.querySelector('textarea')!, { target: { value: lines } });
    act(() => update((d) => void (d.rarities = d.rarities.filter((r) => r.id !== 'gold'))));
    expect(form.queryAllByText(/^Skipped "/).map((li) => li.textContent)).toEqual([
      'Skipped "Kitana - Bogus": "Bogus" isn’t a rarity, source, level, stage or waiting count.',
      'Skipped "Scorpion, Klassic": its rarity has since been removed.',
    ]);
  });

  // Generated by /ship review fixes on 2026-10-13
  // Value: protects=editing the text after a sync removed a heading's rarity keeps its lines skipped; fails_when=an edit
  // forgets the removed rarity, so the heading becomes a card and its lines go under the rarity before it;
  // why_new=the test above never edits the text after the sync; seam=a grabbed update stands in for the sync;
  // no_claim=a real sync, a rarity named after " - "
  it('keeps skipping the lines under a removed heading after the text is edited', () => {
    renderWith([]);
    const form = within(screen.getByRole('heading', { name: 'Add card' }).closest('section')!);
    const lines = 'Gold Kameo\nJade, Lizard\nKori Blade - Epic - F2';
    pasteList(lines);
    act(() => update((d) => void (d.rarities = d.rarities.filter((r) => r.id !== 'kameo-gold'))));
    fireEvent.change(document.querySelector('textarea')!, { target: { value: `${lines}\n` } });
    const add = form.getByRole('button', { name: /^Add (\d|cards)/ });
    expect([
      add.textContent,
      form.queryByText('New: 1 Epic Equip') != null,
      form.queryByText('Skipped "Jade, Lizard": its rarity has since been removed.') != null,
    ]).toEqual(['Add 1', true, true]);
    act(() => add.click());
    expect(saved().cards.map((c: { name: string; rarityId: string; fusion: number }) => [c.name, c.rarityId, c.fusion])).toEqual([['Kori Blade', 'epic', 3]]);
  });

  // Generated by /ship review fixes on 2026-10-13
  // Value: protects=Add keeps the box open with its text while lines a sync left under a removed heading are skipped;
  // fails_when=the box clears and closes once every line it could add is in, so the skipped lines are lost unseen;
  // why_new=the keep-the-box test above covers a line that failed at the tap, not one already skipped; seam=a grabbed
  // update stands in for the sync; no_claim=a real sync
  it('keeps the box open after Add while lines under a removed heading are skipped', () => {
    renderWith([]);
    const form = within(screen.getByRole('heading', { name: 'Add card' }).closest('section')!);
    const lines = 'Gold Kameo\nJade, Lizard\nKori Blade - Epic - F2';
    pasteList(lines);
    act(() => update((d) => void (d.rarities = d.rarities.filter((r) => r.id !== 'kameo-gold'))));
    act(() => form.getByRole('button', { name: 'Add 1' }).click());
    expect(saved().cards.map((c: { name: string }) => c.name)).toEqual(['Kori Blade']);
    expect(document.querySelector('textarea')?.value).toBe(lines);
    expect(form.queryByText('Skipped "Jade, Lizard": its rarity has since been removed.')).not.toBeNull();
  });

  // Generated by /ship review fixes on 2026-10-13
  // Value: protects=with no rarities at all, Paste a list says to add one in Settings and lists no line as removed on
  // another device; fails_when=lines with no rarity to go under read as a rarity removed elsewhere; why_new=every paste
  // test above has rarities; seam=a grabbed update removes them all (a save with none loads the defaults); no_claim=Add
  // card's own form with no rarities
  it('asks for a rarity, not a sync, when a list is pasted with no rarities', () => {
    renderWith([]);
    act(() => update((d) => void (d.rarities = [])));
    const form = within(screen.getByRole('heading', { name: 'Add card' }).closest('section')!);
    fireEvent.click(form.getByRole('button', { name: 'Paste a list…' }));
    fireEvent.change(document.querySelector('textarea')!, { target: { value: 'Jade, Lizard' } });
    expect(form.queryByText('Add a rarity in Settings first: every card needs one.')).not.toBeNull();
    expect(form.queryByText(/its rarity has since been removed/)).toBeNull();
    // The help names no rarity it can't name (no empty "Those use  (the rarity picked above)"); the line under the box
    // says what to do. Dropping the sentence mustn't leave its two spaces either side as a double space.
    const help = form.getByText(/^One card per line\./).textContent;
    expect([/Those (would )?use/.test(help ?? ''), help?.includes('  ')]).toEqual([false, false]);
  });

  // Regression: /ship review of stale-screens-and-schedule — a box opened with no rarities ignored the ones a sync brought
  // Found by /ship on 2026-10-14
  // Value: protects=plain lines in a box opened with no rarities go under the first rarity a sync brings in, and Add saves
  // them; fails_when=the box keeps its empty start rarity, so the lines have none and nothing is offered; why_new=review
  // (adversarial); seam=a grabbed update stands in for the sync; no_claim=a real sync, a rarity picked in the box above
  it('pastes plain names under the first rarity a sync brings to a box opened with none', () => {
    renderWith([]);
    act(() => update((d) => void (d.rarities = [])));
    const form = within(screen.getByRole('heading', { name: 'Add card' }).closest('section')!);
    fireEvent.click(form.getByRole('button', { name: 'Paste a list…' }));
    fireEvent.change(document.querySelector('textarea')!, { target: { value: 'Jade, Lizard' } });
    act(() => update((d) => void (d.rarities = defaultState().rarities)));
    expect(form.getByText(/^(New: |Nothing)/).textContent).toBe('New: 1 Diamond');
    act(() => form.getByRole('button', { name: 'Add 1' }).click());
    expect(saved().cards.map((c: { name: string; rarityId: string }) => [c.name, c.rarityId])).toEqual([['Jade, Lizard', 'diamond']]);
  });

  // Regression: /ship review of stale-screens-and-schedule — lines in a box that followed a synced-in rarity were dropped
  // silently when a sync removed it again
  // Found by /ship on 2026-10-14
  // Value: protects=plain lines under a rarity the box followed from a sync, then lost to another sync before a keystroke,
  // are listed as skipped; fails_when=the followed rarity isn't remembered, so the lines are neither new nor skipped;
  // why_new=review (Red Team): the test above has no second sync; seam=grabbed updates stand in for the syncs; no_claim=a real sync
  it('lists pasted lines as skipped when a sync removes the rarity the box followed, before any typing', () => {
    renderWith([]);
    act(() => update((d) => void (d.rarities = [])));
    const form = within(screen.getByRole('heading', { name: 'Add card' }).closest('section')!);
    fireEvent.click(form.getByRole('button', { name: 'Paste a list…' }));
    fireEvent.change(document.querySelector('textarea')!, { target: { value: 'Jade, Lizard' } });
    // A rarity the box has never seen (the defaults are remembered from when it first drew), then gone again.
    act(() => update((d) => void (d.rarities = [{ ...defaultState().rarities[0], id: 'mythic', label: 'Mythic' }])));
    act(() => update((d) => void (d.rarities = [])));
    expect(form.queryByText('Skipped "Jade, Lizard": its rarity has since been removed.')).not.toBeNull();
  });

  // Generated by /ship review fixes on 2026-10-13
  // Value: protects=a pasted list that updates a listed card and adds a new one does both, closes, and says so in Undo; and
  // if a sync removed that card, adds the rest and keeps the box; fails_when=update lines are dropped, the box closes
  // with lines left, or Undo miscounts; why_new=testing found no paste test with an update line; seam=a grabbed update
  // stands in for the sync; no_claim=a real sync, Stage or source updates
  it('updates a listed card and adds the new one from a pasted list, and keeps the box if a sync removed that card', () => {
    const lines = 'Jade, Lizard - Diamond - F3\nKori Blade - Epic - F2';
    const paste = () => {
      const form = within(screen.getByRole('heading', { name: 'Add card' }).closest('section')!);
      fireEvent.click(form.getByRole('button', { name: 'Paste a list…' }));
      fireEvent.change(document.querySelector('textarea')!, { target: { value: lines } });
      return form.getByRole('button', { name: 'Add 1, update 1' });
    };
    const cards = () => saved().cards.map((c: { name: string; rarityId: string; fusion: number }) => [c.name, c.rarityId, c.fusion]);
    renderWith([{ id: 'jade', name: 'Jade, Lizard', rarityId: 'diamond', fusion: 1, guest: false }]);
    const addAndUpdate = paste();
    act(() => addAndUpdate.click());
    expect(cards()).toEqual([['Jade, Lizard', 'diamond', 4], ['Kori Blade', 'epic', 3]]);
    expect(document.querySelector('textarea')).toBeNull();
    expect(lastUndo?.label).toBe('Added 1 card, updated 1');
    cleanup();
    localStorage.clear();
    vi.restoreAllMocks();

    // A sync removes the card the update line is for, in the same moment as the tap.
    renderWith([{ id: 'jade', name: 'Jade, Lizard', rarityId: 'diamond', fusion: 1, guest: false }]);
    const add = paste();
    act(() => {
      update((d) => void (d.cards = d.cards.filter((c) => c.id !== 'jade')));
      add.click();
    });
    expect(cards()).toEqual([['Kori Blade', 'epic', 3]]);
    expect(document.querySelector('textarea')?.value).toBe(lines);
    expect(lastUndo?.label).toBe('Added 1 card');
  });

  // Generated by /ship review fixes on 2026-10-13
  // Value: protects=plain names in an open Paste a list box move to a rarity picked in Add card's Rarity box after the
  // text was typed; fails_when=the start rarity is frozen when the box opens and ignores a new pick, so Jade stays
  // Diamond; why_new=testing found only the sync side of the start rarity tested, not a pick; seam=none, the screen as
  // a user taps it; no_claim=a heading in the list, which overrides the pick
  it('pastes plain names under a rarity picked in Add card while the box is open', () => {
    renderWith([]);
    const form = within(screen.getByRole('heading', { name: 'Add card' }).closest('section')!);
    pasteList('Jade, Lizard');
    fireEvent.change(form.getByLabelText('Rarity'), { target: { value: 'gold' } });
    expect(form.queryByText('New: 1 Gold')).not.toBeNull();
    act(() => form.getByRole('button', { name: 'Add 1' }).click());
    expect(saved().cards.map((c: { name: string; rarityId: string }) => [c.name, c.rarityId])).toEqual([['Jade, Lizard', 'gold']]);
  });

  // Generated by /ship review fixes on 2026-10-13
  // Value: protects=plain names typed under a picked rarity a sync removed stay skipped when the user then types in Add
  // card's Name box; fails_when=any change to Add card's form resets the start rarity to the one shown, so Jade is added
  // as Diamond; why_new=the edit test above edits the paste box, not Add card's own fields; seam=a grabbed update stands
  // in for the sync; no_claim=a real sync, Add card's other boxes (they share the same setDraft)
  it("keeps skipping plain names under a picked rarity a sync removed, after typing in Add card's Name box", () => {
    renderWith([]);
    const form = within(screen.getByRole('heading', { name: 'Add card' }).closest('section')!);
    fireEvent.change(form.getByLabelText('Rarity'), { target: { value: 'gold' } });
    pasteList('Jade, Lizard\nKori Blade - Epic - F2');
    act(() => update((d) => void (d.rarities = d.rarities.filter((r) => r.id !== 'gold'))));
    fireEvent.change(form.getByPlaceholderText('e.g. Sub-Zero, Klassic (name, variant)'), { target: { value: 'Raiden, Dark' } });
    const add = form.getByRole('button', { name: /^Add (\d|cards)/ });
    expect([add.textContent, form.queryByText('Skipped "Jade, Lizard": its rarity has since been removed.') != null]).toEqual(['Add 1', true]);
    act(() => add.click());
    expect(saved().cards.map((c: { name: string; rarityId: string; fusion: number }) => [c.name, c.rarityId, c.fusion])).toEqual([['Kori Blade', 'epic', 3]]);
  });

  // Generated by /ship review fixes on 2026-10-13
  // Value: protects=a pasted card saved at its goal (deleted at once as done) isn't offered again while the box stays
  // open for a bad line, and Done closes it; fails_when=the box re-reads the pruned card as new, so Add 1 saves it
  // again and again; why_new=the keep-the-box tests above add cards below their goal; seam=none, the screen as a user
  // taps it; no_claim=update lines that reach the goal, a real sync
  it("doesn't offer a pasted card saved at its goal again after Add, and Done closes the box", () => {
    renderWith([]);
    const form = within(screen.getByRole('heading', { name: 'Add card' }).closest('section')!);
    // F10 is Epic Equip's max, so Kori Blade is done as soon as it's saved.
    const add = pasteList('Kori Blade - Epic - F10\nKitana - Bogus');
    act(() => add.click());
    expect(saved().cards.filter((c: { name: string }) => c.name === 'Kori Blade')).toEqual([]);
    expect(lastUndo?.label).toMatch(/^Added 1 card( ·|$)/);
    expect([
      form.queryByRole('button', { name: 'Add 1' }),
      form.queryByText(/^Nothing left to add\./) != null,
      form.queryByRole('button', { name: 'Done' }) != null,
      form.queryByRole('button', { name: 'Cancel' }),
    ]).toEqual([null, true, true, null]);
    act(() => form.getByRole('button', { name: 'Done' }).click());
    expect(document.querySelector('textarea')).toBeNull();
  });

  // Generated by /ship review fixes on 2026-10-13; changed by /ship review fixes (cycle 3) on 2026-10-18
  // Value: protects=a pasted line saved at its top level puts the card on the Maxed record, and editing the line down
  // afterwards doesn't bring it back (only a Stage line does); fails_when=the edited line re-adds a maxed card and drops
  // its record entry; why_new=the test above never edits the line after Add; seam=none, the screen as a user taps it;
  // no_claim=a real sync
  it('skips a pasted line saved at its top level once edited down, as the card is on the Maxed record', () => {
    renderWith([]);
    const form = within(screen.getByRole('heading', { name: 'Add card' }).closest('section')!);
    // F10 is Epic Equip's max, so Kori Blade at F10 is done (and deleted) as soon as it's saved.
    const add = pasteList('Kori Blade - Epic - F10\nKitana - Bogus');
    act(() => add.click());
    expect([saved().cards, form.queryByRole('button', { name: 'Add 1' })]).toEqual([[], null]);
    // The line Add just saved isn't listed as skipped: it went on the record (added by the /ship review on 2026-10-18).
    expect(form.queryByText(/already maxed/)).toBeNull();
    // Changed by /ship review fixes (cycle 3) on 2026-10-18: saved at its top level, Kori Blade went on the Maxed record,
    // so an edited line for it is skipped as already maxed (only a Stage line brings a maxed card back); the paste's Undo
    // is how a slip like this is put right.
    fireEvent.change(document.querySelector('textarea')!, { target: { value: 'Kori Blade - Epic - F2\nKitana - Bogus' } });
    expect([form.queryByRole('button', { name: 'Add 1' }), form.queryByText(/skipping 1 already maxed \(Kori Blade\)/) != null]).toEqual([null, true]);
    expect([saved().cards, saved().maxed]).toEqual([[], [{ name: 'Kori Blade', rarityId: 'epic' }]]);
  });

  // Generated by /ship test coverage audit on 2026-10-13
  // Value: protects=a listed card a pasted update takes to its goal isn't offered as new while the box stays open, and
  // after Done the same line is offered again; fails_when=update lines aren't remembered as handled (Add 1 resaves it),
  // or Done keeps them (the line is never offered again); why_new=the goal test above adds a new card, no test updates
  // one to its goal or re-pastes after Done; seam=none, the screen as a user taps it; no_claim=a real sync
  it('does not offer a card a pasted update took to its goal again, until Done', () => {
    renderWith([{ id: 'kori', name: 'Kori Blade', rarityId: 'epic', fusion: 2, guest: false }]);
    const form = within(screen.getByRole('heading', { name: 'Add card' }).closest('section')!);
    // Epic Equip is tracked until F3, so the update finishes Kori Blade and it's deleted as done.
    fireEvent.click(form.getByRole('button', { name: 'Paste a list…' }));
    fireEvent.change(document.querySelector('textarea')!, { target: { value: 'Kori Blade - Epic - F3\nKitana - Bogus' } });
    act(() => form.getByRole('button', { name: 'update 1' }).click());
    expect(saved().cards).toEqual([]);
    expect([form.queryByRole('button', { name: 'Add 1' }), form.queryByText(/^Nothing left to add\./) != null]).toEqual([null, true]);
    act(() => form.getByRole('button', { name: 'Done' }).click());
    // A fresh list starts with nothing handled: the card, now gone, is offered as new.
    expect(pasteList('Kori Blade - Epic - F3').textContent).toBe('Add 1');
  });

  // Generated by /ship review fixes on 2026-10-19
  // Value: protects=a line whose update finished a card at its kard threshold (done, not maxed) is offered again once
  // edited to a lower level, and Add saves it there; fails_when=handled lines are remembered by card alone, so the edited
  // line stays hidden; why_new=review (testing): the edited-line test above now covers a maxed card, which stays skipped;
  // seam=none, the screen as a user taps it; no_claim=a real sync
  it('offers a line again once edited below the level its update finished the card at', () => {
    renderWith([{ id: 'kori', name: 'Kori Blade', rarityId: 'epic', fusion: 2, guest: false }]);
    const form = within(screen.getByRole('heading', { name: 'Add card' }).closest('section')!);
    fireEvent.click(form.getByRole('button', { name: 'Paste a list…' }));
    fireEvent.change(document.querySelector('textarea')!, { target: { value: 'Kori Blade - Epic - F3\nKitana - Bogus' } });
    act(() => form.getByRole('button', { name: 'update 1' }).click());
    // Done at F3, Epic Equip's kard threshold: gone from the list, and not on the Maxed record.
    expect([saved().cards, saved().maxed ?? []]).toEqual([[], []]);
    fireEvent.change(document.querySelector('textarea')!, { target: { value: 'Kori Blade - Epic - F2\nKitana - Bogus' } });
    act(() => form.getByRole('button', { name: 'Add 1' }).click());
    expect(saved().cards.map((c: { name: string; rarityId: string; fusion: number }) => [c.name, c.rarityId, c.fusion])).toEqual([['Kori Blade', 'epic', 3]]);
  });

  // Generated by /ship review fixes on 2026-10-13
  // Value: protects=a Stage I line that takes an A5 Gold card to its goal isn't offered again as that card coming back
  // maxed; fails_when=handled lines are keyed by the level they read as, so the line re-read as a new A5 card offers
  // Add 1; why_new=the update test above re-reads its line as the same level; this line reads differently once the
  // card is gone; seam=none, the screen as a user taps it; no_claim=Stage II lines, a real sync
  it("doesn't offer a Stage I line again after it took an A5 Gold card to its goal", () => {
    // Stored 16 is A5 for Gold (F0 is 1, F10 is 11); with no cap of its own it's working toward A10.
    renderWith([{ id: 'kenshi', name: 'Kenshi, Elder God', rarityId: 'gold', fusion: 16, maxLevel: null, guest: false }]);
    const form = within(screen.getByRole('heading', { name: 'Add card' }).closest('section')!);
    fireEvent.click(form.getByRole('button', { name: 'Paste a list…' }));
    fireEvent.change(document.querySelector('textarea')!, { target: { value: 'Kenshi, Elder God - Gold - Stage I\nKitana - Bogus' } });
    act(() => form.getByRole('button', { name: 'update 1' }).click());
    // Capped at A5 now, which it's already at, so it's deleted as done.
    expect(saved().cards).toEqual([]);
    expect([form.queryByRole('button', { name: 'Add 1' }), form.queryByText(/^Nothing left to add\./) != null]).toEqual([null, true]);
  });

  // Generated by /ship review fixes on 2026-10-13
  // Value: protects=after an Add that keeps the box open, the status doesn't list the cards it just saved as skipped;
  // fails_when=the re-read list counts the saved cards as already listed, so "skipping 1 already listed (Kori Blade)";
  // why_new=the keep-the-box tests above check the text and lines, not the status's skip count; seam=none, the screen as
  // a user taps it; no_claim=a real sync, lines listed twice in the same paste
  it("doesn't list the cards an Add just saved as skipped while the box stays open", () => {
    renderWith([{ id: 'jade', name: 'Jade, Lizard', rarityId: 'diamond', fusion: 1, guest: false }]);
    const form = within(screen.getByRole('heading', { name: 'Add card' }).closest('section')!);
    // Jade is already listed at F0, so it's skipped before and after; Kori Blade is new until Add saves it.
    const add = pasteList('Kori Blade - Epic - F2\nJade, Lizard - Diamond - F0\nKitana - Bogus');
    expect(form.getByText(/^New: /).textContent).toBe('New: 1 Epic Equip · skipping 1 already listed (Jade, Lizard)');
    act(() => add.click());
    expect(saved().cards.map((c: { name: string }) => c.name)).toEqual(['Jade, Lizard', 'Kori Blade']);
    expect(form.getByText(/^Nothing left to add\./).textContent).toBe('Nothing left to add. · skipping 1 already listed (Jade, Lizard)');
  });

  // Generated by /ship review fixes on 2026-10-13
  // Value: protects=after an Add that keeps the box open, Undo of that Add offers its line as new again (Add 1, New: 1);
  // fails_when=lines an Add saved stay left out after Undo, so the box says nothing is left and the card can't be re-added;
  // why_new=the keep-the-box tests above never take the Add back; seam=the grabbed store's undo stands in for App's Undo
  // bar; no_claim=a real sync, Undo of an Add that closed the box
  it('offers a line as new again after Undo takes back the Add that kept the box open', () => {
    renderWith([]);
    const form = within(screen.getByRole('heading', { name: 'Add card' }).closest('section')!);
    const add = pasteList('Kori Blade - Epic - F2\nKitana - Bogus');
    act(() => add.click());
    expect([saved().cards.map((c: { name: string }) => c.name), form.queryByRole('button', { name: 'Add 1' })]).toEqual([['Kori Blade'], null]);
    act(() => undo());
    expect(saved().cards).toEqual([]);
    expect([form.queryByRole('button', { name: 'Add 1' }) != null, form.getByText(/^(New: |Nothing)/).textContent]).toEqual([true, 'New: 1 Epic Equip']);
    act(() => form.getByRole('button', { name: 'Add 1' }).click());
    expect(saved().cards.map((c: { name: string; fusion: number }) => [c.name, c.fusion])).toEqual([['Kori Blade', 3]]);
  });

  // Generated by /ship review fixes on 2026-10-13
  // Value: protects=after an Add that keeps the box open, deleting the card it just saved offers its line as new again;
  // fails_when=lines an Add saved stay left out while the box is open, so a card deleted since can't be re-added from it;
  // why_new=the Undo test above restores the save as a whole, not a delete of one card; seam=a grabbed update stands in
  // for Delete on the card (or a sync deleting it); no_claim=a real sync
  it('offers a line as new again after the card an Add just saved is deleted', () => {
    renderWith([]);
    const form = within(screen.getByRole('heading', { name: 'Add card' }).closest('section')!);
    const add = pasteList('Kori Blade - Epic - F2\nKitana - Bogus');
    act(() => add.click());
    expect(form.queryByRole('button', { name: 'Add 1' })).toBeNull();
    act(() => update((d) => void (d.cards = d.cards.filter((c) => c.name !== 'Kori Blade'))));
    expect([form.queryByRole('button', { name: 'Add 1' }) != null, form.getByText(/^(New: |Nothing)/).textContent]).toEqual([true, 'New: 1 Epic Equip']);
  });

  // Generated by /ship review fixes on 2026-10-13
  // Value: protects=after an Add, a line skipped as already listed stays listed as skipped when Add saved the same name
  // under another rarity; fails_when=the skipped filter matches by name alone, so the Diamond Scorpion drops off the
  // status; why_new=the skip-status test above has no same-named cards of different rarities; seam=none, the screen as a
  // user taps it; no_claim=a real sync, the parser's keys (cardList.test.ts)
  it('keeps listing a same-named card of another rarity as skipped after Add saved the new one', () => {
    renderWith([{ id: 'scorpion', name: 'Scorpion, Klassic', rarityId: 'diamond', fusion: 1, guest: false }]);
    const form = within(screen.getByRole('heading', { name: 'Add card' }).closest('section')!);
    // The Diamond one is listed at F0 already, so it's skipped; the Gold one is new.
    const add = pasteList('Scorpion, Klassic - Gold - F0\nScorpion, Klassic - Diamond - F0\nKitana - Bogus');
    expect(form.getByText(/^New: /).textContent).toBe('New: 1 Gold · skipping 1 already listed (Scorpion, Klassic)');
    act(() => add.click());
    expect(saved().cards.map((c: { name: string; rarityId: string; fusion: number }) => [c.name, c.rarityId, c.fusion])).toEqual([
      ['Scorpion, Klassic', 'diamond', 1],
      ['Scorpion, Klassic', 'gold', 1],
    ]);
    expect(form.getByText(/^Nothing left to add\./).textContent).toBe('Nothing left to add. · skipping 1 already listed (Scorpion, Klassic)');
  });

  // Generated by /ship review fixes on 2026-10-13
  // Value: protects=a line pasted twice is listed as skipped twice with no duplicate React keys, for bad lines and lines
  // whose rarity was removed; fails_when=the skipped items are keyed by the line alone, so React warns and may drop one;
  // why_new=the skip tests above quote each line once; seam=console.error spied for React's key warning, a grabbed update
  // stands in for the sync; no_claim=a real sync
  it('lists a line pasted twice as skipped twice without duplicate keys', () => {
    renderWith([]);
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    const form = within(screen.getByRole('heading', { name: 'Add card' }).closest('section')!);
    // The same Jade line under two headings is two cards (one per rarity), so both are skipped once both rarities go.
    pasteList('Kitana - Bogus\nKitana - Bogus\nGold\nJade, Lizard\nGold Kameo\nJade, Lizard');
    act(() => update((d) => void (d.rarities = d.rarities.filter((r) => r.id !== 'gold' && r.id !== 'kameo-gold'))));
    expect(form.queryAllByText(/^Skipped "/).map((li) => li.textContent)).toEqual([
      'Skipped "Kitana - Bogus": "Bogus" isn’t a rarity, source, level, stage or waiting count.',
      'Skipped "Kitana - Bogus": "Bogus" isn’t a rarity, source, level, stage or waiting count.',
      'Skipped "Jade, Lizard": its rarity has since been removed.',
      'Skipped "Jade, Lizard": its rarity has since been removed.',
    ]);
    expect(errors.mock.calls.map((c) => c.join(' ')).filter((m) => /same key/.test(m))).toEqual([]);
  });

  // Generated by /ship review fixes on 2026-10-13
  // Value: protects=Add card says when a sync removed the rarity picked and names the rarity the card goes in as;
  // fails_when=the form switches to the first rarity silently, so Add saves a card as Diamond the user picked as Gold;
  // why_new=the fallback tests above check the boxes and what Add saves, not the notice; seam=a grabbed update stands in
  // for the sync; no_claim=a real sync, the pack editor's Add card (PacksView.test.tsx)
  it('says the card goes in as the first rarity once a sync removed the one picked', () => {
    renderWith([]);
    const form = within(screen.getByRole('heading', { name: 'Add card' }).closest('section')!);
    const notice = 'The rarity picked here has since been removed, so this card goes in as Diamond.';
    fireEvent.change(form.getByLabelText('Rarity'), { target: { value: 'gold' } });
    expect(form.queryByText(notice)).toBeNull();
    act(() => update((d) => void (d.rarities = d.rarities.filter((r) => r.id !== 'gold'))));
    expect(form.queryByText(notice)).not.toBeNull();
  });

  // Generated by /ship review fixes on 2026-10-13
  // Value: protects=after an Add that left a bad line, fixing it in the box keeps Done (not Cancel) next to Add;
  // fails_when=typing clears the after-Add state, so Cancel returns and closing keeps the old text for next time;
  // why_new=the Done tests above never type after Add; seam=none, the screen as a user taps it; no_claim=the parser's
  // reasons (cardList.test.ts)
  it('keeps Done in place of Cancel when the text is edited after Add', () => {
    renderWith([]);
    const form = within(screen.getByRole('heading', { name: 'Add card' }).closest('section')!);
    const add = pasteList('Kori Blade - Epic - F2\nKitana - Bogus');
    act(() => add.click());
    fireEvent.change(document.querySelector('textarea')!, { target: { value: 'Kori Blade - Epic - F2\nKitana, Klassic' } });
    expect([
      form.queryByRole('button', { name: 'Done' }) != null,
      form.queryByRole('button', { name: 'Cancel' }),
      form.queryByRole('button', { name: 'Add 1' }) != null,
    ]).toEqual([true, null, true]);
    act(() => form.getByRole('button', { name: 'Add 1' }).click());
    expect(saved().cards.map((c: { name: string }) => c.name)).toEqual(['Kori Blade', 'Kitana, Klassic']);
    expect(document.querySelector('textarea')).toBeNull();
  });

  // Generated by /ship review fixes on 2026-10-13
  // Value: protects=the paste box's help says plain names are skipped once a sync removed the rarity picked above;
  // fails_when=it still calls the removed rarity "the rarity picked above", as if those lines would be added;
  // why_new=the skip tests above check the lines, not the help; seam=a grabbed update stands in for the sync;
  // no_claim=a real sync, the wording while the rarity is still there
  it('says plain names are skipped once a sync removed the rarity picked above', () => {
    renderWith([]);
    const form = within(screen.getByRole('heading', { name: 'Add card' }).closest('section')!);
    fireEvent.change(form.getByLabelText('Rarity'), { target: { value: 'gold' } });
    fireEvent.click(form.getByRole('button', { name: 'Paste a list…' }));
    act(() => update((d) => void (d.rarities = d.rarities.filter((r) => r.id !== 'gold'))));
    expect(form.getByText(/^One card per line\./).textContent).toContain("Those would use Gold, which has since been removed, so they're skipped until");
  });

  // Regression: /ship review of stale-screens-and-schedule — a pasted update to a card left without its rarity threw
  // Found by /ship on 2026-10-14
  // Value: protects=Paste a list's Add skips an update line for a card whose rarity a sync removed (the card kept, as an
  // older build or an imported file can leave it), saves nothing and doesn't throw; fails_when=the update is applied and
  // its goal checked against a rarity that isn't there, so Add throws; why_new=review (adversarial); seam=a grabbed update
  // stands in for the sync, SyncLoop.nextStamp spied; no_claim=a real sync, how such a card came to be
  it('saves nothing for a pasted update to a card a sync left without its rarity', () => {
    const stamps = renderWith([{ id: 'kori', name: 'Kori Blade', rarityId: 'epic', fusion: 1, guest: false }]);
    const form = within(screen.getByRole('heading', { name: 'Add card' }).closest('section')!);
    fireEvent.click(form.getByRole('button', { name: 'Paste a list…' }));
    fireEvent.change(document.querySelector('textarea')!, { target: { value: 'Kori Blade - Epic - F2' } });
    const add = form.getByRole('button', { name: 'update 1' });
    // A throw in a click handler reaches the window, not the test.
    const thrown: string[] = [];
    const onError = (e: ErrorEvent) => void (thrown.push(String(e.error)), e.preventDefault());
    window.addEventListener('error', onError);
    act(() => {
      update((d) => void (d.rarities = d.rarities.filter((r) => r.id !== 'epic')));
      add.click();
    });
    window.removeEventListener('error', onError);
    expect(thrown).toEqual([]);
    expect(saved().cards.map((c: { id: string; fusion: number }) => [c.id, c.fusion])).toEqual([['kori', 1]]);
    expect(stamps).toHaveBeenCalledTimes(1); // the sync stand-in only
  });

  // Regression: /ship review of stale-screens-and-schedule — a pasted update to a card without its rarity was offered,
  // and did nothing
  // Found by /ship on 2026-10-14
  // Value: protects=once a sync leaves a pasted update's card without its rarity, the line is listed as skipped and no
  // update is offered; fails_when=the screen still counts it ("updating 1", an "update 1" button that saves nothing);
  // why_new=review (Red Team): the test above taps before the screen redraws; seam=a grabbed update stands in for the
  // sync; no_claim=a real sync
  it('lists a pasted update as skipped once a sync left its card without its rarity', () => {
    renderWith([{ id: 'kori', name: 'Kori Blade', rarityId: 'epic', fusion: 1, guest: false }]);
    const form = within(screen.getByRole('heading', { name: 'Add card' }).closest('section')!);
    fireEvent.click(form.getByRole('button', { name: 'Paste a list…' }));
    fireEvent.change(document.querySelector('textarea')!, { target: { value: 'Kori Blade - Epic - F2' } });
    expect(form.queryByRole('button', { name: 'update 1' })).not.toBeNull();
    act(() => update((d) => void (d.rarities = d.rarities.filter((r) => r.id !== 'epic'))));
    expect(form.queryByText('Skipped "Kori Blade - Epic - F2": its rarity has since been removed.')).not.toBeNull();
    expect(form.queryByRole('button', { name: 'update 1' })).toBeNull();
    expect(form.queryByText(/updating 1 already listed/)).toBeNull();
  });

  // Generated by /ship test coverage audit on 2026-10-14
  // Value: protects=once a sync leaves a pasted update's card without its rarity, the status and Add button read as if the
  // line weren't an update, alone and next to a new card; fails_when=the count, the status or the button label still use
  // every pasted update, so the button is enabled with no label, the status is blank, or it reads "Add 1, " or "Add
  // 1update 1"; why_new=the test above checks only that "update 1" and "updating 1" are gone; seam=a grabbed update
  // stands in for the sync; no_claim=a real sync, what Add saves (the test before it)
  it('labels Add and the status without a pasted update whose card a sync left without its rarity', () => {
    renderWith([{ id: 'kori', name: 'Kori Blade', rarityId: 'epic', fusion: 1, guest: false }]);
    const form = within(screen.getByRole('heading', { name: 'Add card' }).closest('section')!);
    fireEvent.click(form.getByRole('button', { name: 'Paste a list…' }));
    fireEvent.change(document.querySelector('textarea')!, { target: { value: 'Kori Blade - Epic - F2' } });
    act(() => update((d) => void (d.rarities = d.rarities.filter((r) => r.id !== 'epic'))));
    const status = () => form.getByText(/^(New: |Nothing)/).textContent;
    // The paste box's Add button, whatever it reads: it sits next to Cancel.
    const add = () => form.getByRole('button', { name: 'Cancel' }).nextElementSibling as HTMLButtonElement;
    expect([status(), add().textContent, add().disabled]).toEqual(['Nothing to add yet.', 'Add cards', true]);

    fireEvent.change(document.querySelector('textarea')!, { target: { value: 'Kori Blade - Epic - F2\nJade, Lizard - Gold' } });
    expect([status(), add().textContent, add().disabled]).toEqual(['New: 1 Gold', 'Add 1', false]);
  });

  // Regression: /ship review of stale-screens-and-schedule — a list typed after an Add hid the cards that Add saved
  // Found by /ship on 2026-10-14
  // Value: protects=after an Add that kept the box open, a new list typed in it lists a card that Add saved as skipped;
  // fails_when=editing the text keeps the Add's "just added" cards, so the new list's line for one of them is neither
  // new nor skipped and drops off the status; why_new=review (adversarial); seam=none, the screen as a user taps it;
  // no_claim=a real sync, Undo after the edit
  it('lists a card an Add just saved as skipped once a new list is typed in the box', () => {
    renderWith([]);
    const form = within(screen.getByRole('heading', { name: 'Add card' }).closest('section')!);
    const add = pasteList('Jade, Lizard\nKitana - Bogus');
    act(() => add.click());
    expect(saved().cards.map((c: { name: string }) => c.name)).toEqual(['Jade, Lizard']);
    fireEvent.change(document.querySelector('textarea')!, { target: { value: 'Jade, Lizard' } });
    expect(form.getByText(/^(New: |Nothing)/).textContent).toBe('Nothing left to add. · skipping 1 already listed (Jade, Lizard)');
  });

  // Regression: /ship review of stale-screens-and-schedule — an Add hid every skipped copy of a card it just saved
  // Found by /ship on 2026-10-14
  // Value: protects=a line pasted twice still lists its second copy as skipped after an Add that kept the box open;
  // fails_when=the Add's "just added" cards hide every skipped copy of their line, not one, so the status drops "skipping
  // 1 already listed"; why_new=review (adversarial); seam=none, the screen as a user taps it; no_claim=a real sync, a line
  // pasted three times
  it('still lists the second copy of a line pasted twice as skipped after an Add', () => {
    renderWith([]);
    const form = within(screen.getByRole('heading', { name: 'Add card' }).closest('section')!);
    const status = () => form.getByText(/^(New: |Nothing)/).textContent;
    const add = pasteList('Jade, Lizard\nJade, Lizard\nKitana - Bogus');
    expect(status()).toBe('New: 1 Diamond · skipping 1 already listed (Jade, Lizard)');
    act(() => add.click());
    expect([saved().cards.map((c: { name: string }) => c.name), status()]).toEqual([['Jade, Lizard'], 'Nothing left to add. · skipping 1 already listed (Jade, Lizard)']);
  });

  // Regression: /ship review of stale-screens-and-schedule — after Undo of an Add, a line pasted twice lost its skip note
  // Found by /ship on 2026-10-14
  // Value: protects=after Undo takes back an Add that kept the box open, a line pasted twice is new once and its second
  // copy is listed as skipped again; fails_when=the Add's "just added" cards still hide a skipped copy after they're gone,
  // so the status drops "skipping 1 already listed"; why_new=review (Red Team): the Undo test above pastes each line
  // once; seam=the grabbed store's undo stands in for App's Undo bar; no_claim=a real sync, a delete of the card
  it('lists the second copy of a line pasted twice as skipped again after Undo takes back the Add', () => {
    renderWith([]);
    const form = within(screen.getByRole('heading', { name: 'Add card' }).closest('section')!);
    const status = () => form.getByText(/^(New: |Nothing)/).textContent;
    const add = pasteList('Jade, Lizard\nJade, Lizard\nKitana - Bogus');
    act(() => add.click());
    act(() => undo());
    expect([saved().cards, status()]).toEqual([[], 'New: 1 Diamond · skipping 1 already listed (Jade, Lizard)']);
  });

  // Regression: /ship review of stale-screens-and-schedule — after Undo of a pasted update, a line pasted twice lost its
  // skip note
  // Found by /ship on 2026-10-14
  // Value: protects=after Undo takes back an update that kept the box open, an update line pasted twice is offered once
  // and its second copy listed as skipped again; fails_when=the update's card is still saved, so it still hides a skipped
  // copy though its line is offered again; why_new=review (testing, maintainability): the Undo test above adds a new
  // card; seam=the grabbed store's undo stands in for App's Undo bar; no_claim=a real sync
  it('lists the second copy of an update line pasted twice as skipped again after Undo takes back the update', () => {
    renderWith([{ id: 'kori', name: 'Kori Blade', rarityId: 'epic', fusion: 1, guest: false }]);
    const form = within(screen.getByRole('heading', { name: 'Add card' }).closest('section')!);
    fireEvent.click(form.getByRole('button', { name: 'Paste a list…' }));
    fireEvent.change(document.querySelector('textarea')!, { target: { value: 'Kori Blade - Epic - F2\nKori Blade - Epic - F2\nKitana - Bogus' } });
    act(() => form.getByRole('button', { name: 'update 1' }).click());
    act(() => undo());
    expect(saved().cards[0].fusion).toBe(1);
    expect(form.queryByText(/updating 1 already listed \(Kori Blade\) · skipping 1 already listed \(Kori Blade\)/)).not.toBeNull();
  });

  // Regression: /ship review of stale-screens-and-schedule — Add saved a pasted update a sync had already made
  // Found by /ship on 2026-10-14
  // Value: protects=Paste a list's Add saves nothing, and keeps the last Undo, for an update a sync made after the list was
  // read; fails_when=the patch is applied whether or not it changes anything, so the save is stamped and synced and Undo
  // becomes "Updated 1"; why_new=review (Red Team): the sync-race tests above add new cards; seam=a grabbed update stands in
  // for the sync, SyncLoop.nextStamp spied; no_claim=a real sync
  it('saves nothing for a pasted update a sync made just before Add', () => {
    const stamps = renderWith([{ id: 'kori', name: 'Kori Blade', rarityId: 'epic', fusion: 1, guest: false }]);
    const form = within(screen.getByRole('heading', { name: 'Add card' }).closest('section')!);
    fireEvent.click(form.getByRole('button', { name: 'Paste a list…' }));
    fireEvent.change(document.querySelector('textarea')!, { target: { value: 'Kori Blade - Epic - F2' } });
    const add = form.getByRole('button', { name: 'update 1' });
    act(() => {
      update((d) => void (d.cards[0].fusion = 3));
      add.click();
    });
    expect([saved().cards[0].fusion, lastUndo]).toEqual([3, null]);
    expect(stamps).toHaveBeenCalledTimes(1); // the sync stand-in only
  });

  // Regression: /ship review of stale-screens-and-schedule — lines under a rarity a sync brought in and then took away
  // vanished from the paste box
  // Found by /ship on 2026-10-14
  // Value: protects=plain lines under a rarity picked above after a sync brought it in are listed as skipped when a sync
  // removes it before the next keystroke; fails_when=only a box with no rarity remembers the one it moves to, so the
  // lines are neither new nor skipped; why_new=review (Red Team): the test above starts with no rarities; seam=grabbed
  // updates stand in for the syncs; no_claim=a real sync
  it('lists pasted lines as skipped when a sync removes a rarity it brought in and that was then picked', () => {
    renderWith([]);
    const form = within(screen.getByRole('heading', { name: 'Add card' }).closest('section')!);
    fireEvent.click(form.getByRole('button', { name: 'Paste a list…' }));
    fireEvent.change(document.querySelector('textarea')!, { target: { value: 'Jade, Lizard' } });
    act(() => update((d) => void d.rarities.push({ ...defaultState().rarities[0], id: 'mythic', label: 'Mythic' })));
    fireEvent.change(form.getByLabelText('Rarity'), { target: { value: 'mythic' } });
    expect(form.getByText(/^New: /).textContent).toBe('New: 1 Mythic');
    act(() => update((d) => void (d.rarities = d.rarities.filter((r) => r.id !== 'mythic'))));
    expect(form.queryByText('Skipped "Jade, Lizard": its rarity has since been removed.')).not.toBeNull();
  });

  // Generated for the entry goal rule (user request, 2026-10-14)
  // Value: protects=a card added or pasted at or past its kard threshold, while its rarity is tracked only that far, is
  // saved tracked on to its max, and the form says so; fails_when=it keeps the F3 goal and is deleted at once as done;
  // why_new=new rule; seam=none, the screen as a user taps it; no_claim=the pack editor (PacksView.test.tsx)
  it('saves a card entered at or past F3 under an F3 Track until tracked on to its max', () => {
    renderWith([]);
    const form = within(screen.getByRole('heading', { name: 'Add card' }).closest('section')!);
    fireEvent.change(form.getByPlaceholderText('e.g. Sub-Zero, Klassic (name, variant)'), { target: { value: 'Lin Kuei Gloves' } });
    fireEvent.change(form.getByLabelText('Rarity'), { target: { value: 'epic' } });
    fireEvent.change(form.getByLabelText('Current level'), { target: { value: '11' } }); // F10, its max
    expect([form.queryByText("That level is already the card's goal, so it would be done at once: pick a lower level to add it.") != null, (form.getByRole('button', { name: 'Add' }) as HTMLButtonElement).disabled]).toEqual([true, true]);
    fireEvent.change(form.getByLabelText('Current level'), { target: { value: '4' } }); // F3
    expect(form.queryByText('Already at F3 or past it, so this one is tracked on to F10.')).not.toBeNull();
    // The level decides the goal now, so the form shows it rather than a choice Add would ignore.
    expect([form.queryByText('Goal: Max (F10)') != null, form.queryByLabelText('Goal')]).toEqual([true, null]);
    act(() => form.getByRole('button', { name: 'Add' }).click());
    const add = pasteList('Kori Blade - Epic - F3');
    act(() => add.click());
    const cards = saved().cards.map((c: { name: string; fusion: number; goal?: string }) => [c.name, c.fusion, c.goal]);
    expect(cards).toEqual([['Lin Kuei Gloves', 4, 'max'], ['Kori Blade', 4, 'max']]);
  });

  // Generated for the entry goal rule (review, 2026-10-14)
  // Value: protects=a character entered past its rarity's F3 Track until shows its Goal of Max, which can be set back to
  // F3 once a mistyped level is lowered; fails_when=characters never show a Goal box, so the entry-made Max can't be seen
  // or undone; why_new=review (maintainability, Red Team); seam=none, the screen as a user taps it; no_claim=Paste a list
  it("shows a character's entry-made Goal of Max, and lets it go back to F3", () => {
    renderWith([], 'cards', (s) => void (s.rarities.find((r) => r.id === 'diamond')!.goal = 'threshold'));
    const addCard = screen.getByRole('heading', { name: 'Add card' }).closest('section')!;
    const form = within(addCard);
    fireEvent.change(form.getByPlaceholderText('e.g. Sub-Zero, Klassic (name, variant)'), { target: { value: 'Scorpion' } });
    fireEvent.change(form.getByLabelText('Current level'), { target: { value: '4' } }); // F3, meant to be F2
    act(() => form.getByRole('button', { name: 'Add' }).click());
    const rowGoal = () => screen.getAllByLabelText('Goal').find((el) => !addCard.contains(el)) as HTMLSelectElement;
    expect([saved().cards[0].goal, rowGoal().value]).toEqual(['max', 'max']);
    fireEvent.click(screen.getByRole('button', { name: 'Lower level' }));
    fireEvent.change(rowGoal(), { target: { value: 'threshold' } });
    expect([saved().cards[0].fusion, saved().cards[0].goal]).toEqual([3, undefined]);
  });

  // Generated by /ship review fixes on 2026-10-14
  // Value: protects=a character whose rarity tracks to the kard threshold keeps a Goal of Max picked in the form below
  // F3, and its row's Max names its own cap; fails_when=add() drops the form's Goal for characters, or the Max option
  // names the rarity's top level (A10) for a Gold card capped at A5; why_new=review (testing, design): the tests above
  // enter characters at F3, where the level decides; seam=none, the screen as a user taps it; no_claim=Paste a list
  it('keeps a Goal of Max picked for a threshold-tracked character, and names its own cap', () => {
    renderWith([{ id: 'kenshi', name: 'Kenshi', rarityId: 'gold', fusion: 2, maxLevel: 16, guest: false }], 'cards', (s) =>
      s.rarities.filter((r) => r.kind === 'character').forEach((r) => (r.goal = 'threshold')),
    );
    const addCard = screen.getByRole('heading', { name: 'Add card' }).closest('section')!;
    const form = within(addCard);
    fireEvent.change(form.getByPlaceholderText('e.g. Sub-Zero, Klassic (name, variant)'), { target: { value: 'Scorpion' } });
    fireEvent.change(form.getByLabelText('Goal'), { target: { value: 'max' } });
    act(() => form.getByRole('button', { name: 'Add' }).click());
    expect(saved().cards.find((c: { name: string }) => c.name === 'Scorpion').goal).toBe('max');
    // Kenshi is Gold capped at A5 (stored 16), so its row's Max is A5, not Gold's A10.
    const rowGoal = screen.getAllByLabelText('Goal').find((el) => !addCard.contains(el) && el.closest('[class]')?.textContent?.includes('A5'));
    expect(rowGoal && [...(rowGoal as HTMLSelectElement).options].map((o) => o.textContent)).toEqual(['F3 (Kards finish it)', 'Max (A5)']);
    // So does Add card's fixed Goal once the level decides it: a Gold card capped at A5, entered at F3.
    fireEvent.change(form.getByLabelText('Rarity'), { target: { value: 'gold' } });
    fireEvent.change(form.getByLabelText('Max'), { target: { value: '16' } });
    fireEvent.change(form.getByLabelText('Current level'), { target: { value: '4' } });
    expect([form.queryByText('Goal: Max (A5)') != null, form.queryByLabelText('Goal')]).toEqual([true, null]);
    // Extended by /ship test coverage audit on 2026-10-14 (the note names the same cap)
    // Value: protects=Add card's note for a Gold card capped at A5 entered at F3 says it's tracked on to A5, as its Goal
    // label does; fails_when=goalNote names the rarity's top level (A10) instead of the card's own cap; why_new=only the
    // Goal label's A5 is checked, and every "tracked on to" note test is F10 gear; seam=none; no_claim=none beyond protects
    expect(form.queryByText('Already at F3 or past it, so this one is tracked on to A5.')).not.toBeNull();
  });

  // Generated by /ship review fixes on 2026-10-14
  // Value: protects=Add card's Goal for gear whose rarity tracks to Max is fixed at F3 or past it (no F3 choice Add would
  // ignore), and a level a sync took off the rarity shows as not owned with a note to match; fails_when=the form offers
  // F3 at F5, or works out its Goal and note from the level it no longer has; why_new=review (maintainability, Red
  // Team); seam=a grabbed update stands in for the sync; no_claim=a real sync
  it('fixes the Goal for Max-tracked gear past F3, and reads a level a sync cut as not owned', () => {
    renderWith([], 'cards', (s) => void (s.rarities.find((r) => r.id === 'rare')!.goal = 'max'));
    const form = within(screen.getByRole('heading', { name: 'Add card' }).closest('section')!);
    fireEvent.change(form.getByLabelText('Rarity'), { target: { value: 'rare' } });
    fireEvent.change(form.getByLabelText('Current level'), { target: { value: '6' } }); // F5
    expect([form.queryByText('Goal: Max (F10)') != null, form.queryByLabelText('Goal')]).toEqual([true, null]);
    fireEvent.change(form.getByLabelText('Rarity'), { target: { value: 'epic' } });
    fireEvent.change(form.getByLabelText('Current level'), { target: { value: '9' } }); // F8
    // Epic now goes up to F5 only, so F8 isn't a level it has.
    act(() => update((d) => void (d.rarities.find((r) => r.id === 'epic')!.dupesPerLevel = [1, 1, 1, 1, 1])));
    const value = (label: string) => (form.getByLabelText(label) as HTMLSelectElement).value;
    expect([value('Current level'), value('Goal'), form.queryByText(/is tracked only until F3/) != null]).toEqual(['0', 'threshold', true]);
  });

  // Generated by /ship test coverage audit on 2026-10-14
  // Value: protects=Enter in Add card's name box at the card's goal saves nothing and keeps the typed name, as the
  // greyed-out Add does, and adds it once a lower level is picked; fails_when=add() loses its at-goal guard, so Enter saves
  // a card that's removed at once as maxed and clears the name; why_new=only the greyed-out button is tested, never Enter;
  // seam=none; no_claim=the Tower box's Enter (same add())
  it("adds nothing on Enter at a card's goal, keeping the name, and adds it once the level is lower", () => {
    const stamps = renderWith([]);
    const form = within(screen.getByRole('heading', { name: 'Add card' }).closest('section')!);
    const name = form.getByPlaceholderText('e.g. Sub-Zero, Klassic (name, variant)') as HTMLInputElement;
    fireEvent.change(name, { target: { value: 'Frost' } });
    fireEvent.change(form.getByLabelText('Current level'), { target: { value: '11' } }); // Diamond F10, its max
    fireEvent.keyDown(name, { key: 'Enter' });
    expect([saved().cards.length, lastUndo, name.value, stamps.mock.calls.length]).toEqual([0, null, 'Frost', 0]);
    fireEvent.change(form.getByLabelText('Current level'), { target: { value: '10' } }); // F9
    fireEvent.keyDown(name, { key: 'Enter' });
    expect([saved().cards.map((c: { name: string; fusion: number }) => [c.name, c.fusion]), name.value]).toEqual([[['Frost', 10]], '']);
  });

  // Regression: /ship review of stale-screens-and-schedule — Add card's note didn't follow the Goal Add would save
  // Found by /ship on 2026-10-14
  // Value: protects=Add card's note follows the Goal Add saves: at F10 with Goal Max picked it says the card would be done
  // at once and to pick a lower level, and once a sync makes the gear a character tracked to Max it no longer says F3; fails_when=the note
  // reads the draft's own Goal, so it's missing at F10 or says F3 for a card saved to max; why_new=review (coverage
  // audit, Red Team); seam=a grabbed update stands in for the sync; no_claim=a real sync
  it('says what Add will do with the Goal it saves, after a Goal pick and after a sync', () => {
    renderWith([], 'cards', (s) => void (s.rarities.find((r) => r.id === 'epic')!.goal = 'max'));
    const form = within(screen.getByRole('heading', { name: 'Add card' }).closest('section')!);
    const note = () => form.queryByText(/tracked only until|tracked on to|pick a lower level/)?.textContent ?? null;
    fireEvent.change(form.getByLabelText('Rarity'), { target: { value: 'epic' } });
    fireEvent.change(form.getByLabelText('Goal'), { target: { value: 'threshold' } });
    // Epic tracks to Max, so the F3 is this card's own Goal.
    expect(note()).toBe('This card is tracked only until F3. After that, your Fusion Up Kards can max it.');
    // Epic made a character rarity tracked to Max: no Goal box, so Add saves it to max and the F3 note goes.
    act(() => update((d) => void (d.rarities.find((r) => r.id === 'epic')!.kind = 'character')));
    expect([note(), form.queryByLabelText('Goal')]).toEqual([null, null]);
    act(() => update((d) => void (d.rarities.find((r) => r.id === 'epic')!.kind = 'equipment')));
    fireEvent.change(form.getByLabelText('Goal'), { target: { value: 'max' } });
    fireEvent.change(form.getByLabelText('Current level'), { target: { value: '6' } }); // F5, Goal Max picked first
    expect(note()).toBe('Already at F3 or past it, so this one is tracked on to F10.');
    fireEvent.change(form.getByLabelText('Current level'), { target: { value: '11' } }); // F10
    expect(note()).toBe("That level is already the card's goal, so it would be done at once: pick a lower level to add it.");
    // A card with no Goal choice says so too: Diamond at F10.
    fireEvent.change(form.getByLabelText('Rarity'), { target: { value: 'diamond' } });
    fireEvent.change(form.getByLabelText('Current level'), { target: { value: '11' } });
    expect(note()).toBe("That level is already the card's goal, so it would be done at once: pick a lower level to add it.");
  });

  // Regression: /ship review of stale-screens-and-schedule — a Kameo draft kept a hidden level after a sync
  // Found by /ship on 2026-10-14
  // Value: protects=once a sync makes the picked rarity a Kameo, Add card shows no at-goal note and saves the Kameo not
  // owned, kept; fails_when=the draft's hidden F0 stays, so the form says it's done and Add saves an owned Kameo that's
  // removed at once (or Add is greyed out with no level box to change); why_new=review (checklist); seam=a grabbed update
  // stands in for the sync; no_claim=a real sync
  it('adds a Kameo as not owned once a sync made the picked rarity a Kameo', () => {
    renderWith([]);
    const form = within(screen.getByRole('heading', { name: 'Add card' }).closest('section')!);
    fireEvent.change(form.getByPlaceholderText('e.g. Sub-Zero, Klassic (name, variant)'), { target: { value: 'Frost' } });
    fireEvent.change(form.getByLabelText('Current level'), { target: { value: '1' } }); // F0
    act(() => update((d) => void Object.assign(d.rarities.find((r) => r.id === 'diamond')!, { kind: 'kameo', dupesPerLevel: [], fusionUpThreshold: null })));
    expect([form.queryByText(/pick a lower level/), form.queryByLabelText('Current level')]).toEqual([null, null]);
    act(() => form.getByRole('button', { name: 'Add' }).click());
    expect(saved().cards.map((c: { name: string; fusion: number }) => [c.name, c.fusion])).toEqual([['Frost', 0]]);
  });

  // Regression: /ship review of stale-screens-and-schedule — a list opened after a rarity was removed blamed the removal
  // Found by /ship on 2026-10-14
  // Value: protects=a Paste a list box opened after a sync removed a rarity treats its name as not a rarity, not as one
  // "since removed"; fails_when=opening the box remembers every rarity the page has seen, so lines name a removal that
  // happened before the list; why_new=review (adversarial); seam=a grabbed update stands in for the sync; no_claim=a real sync
  it('reads a rarity removed before the box was opened as not a rarity', () => {
    renderWith([]);
    act(() => update((d) => void (d.rarities = d.rarities.filter((r) => r.id !== 'gold'))));
    const form = within(screen.getByRole('heading', { name: 'Add card' }).closest('section')!);
    pasteList('Jade, Lizard - Gold - F2\nKitana');
    expect([form.queryByText(/has since been removed/), form.queryByText(/isn.t a rarity, source, level, stage or waiting count/) != null]).toEqual([null, true]);
  });

  // Regression: /ship review of stale-screens-and-schedule — a list kept by Cancel lost the rarities it was typed with
  // Found by /ship on 2026-10-14
  // Value: protects=text kept by Cancel, reopened after a sync removed its heading's rarity, lists the lines under it as
  // skipped rather than turning the heading into a card; fails_when=reopening always starts from the rarities as they are
  // now, so Add saves a card named "Gold Kameo" and files the line under the rarity picked above; why_new=review (Red
  // Team); seam=a grabbed update stands in for the sync; no_claim=a real sync
  it('keeps the rarities a list was typed with when it is reopened after Cancel', () => {
    renderWith([]);
    const form = within(screen.getByRole('heading', { name: 'Add card' }).closest('section')!);
    pasteList('Gold Kameo\nJade, Lizard');
    expect(form.getByText(/^New: /).textContent).toBe('New: 1 Gold Kameo');
    fireEvent.click(form.getByRole('button', { name: 'Cancel' }));
    act(() => update((d) => void (d.rarities = d.rarities.filter((r) => r.id !== 'kameo-gold'))));
    fireEvent.click(form.getByRole('button', { name: 'Paste a list…' }));
    expect(form.queryByText('Skipped "Jade, Lizard": its rarity has since been removed.')).not.toBeNull();
  });

  // Regression: /ship review of stale-screens-and-schedule — a list reopened after Cancel filed its plain lines under
  // another rarity
  // Found by /ship on 2026-10-14
  // Value: protects=plain lines kept by Cancel stay under the rarity picked above when they were typed, so once a sync
  // removes it they're skipped; fails_when=reopening restarts the list from the rarity the form now shows, saving the
  // lines under it; why_new=review (Red Team): the test above covers a heading, not the rarity picked above; seam=a
  // grabbed update stands in for the sync; no_claim=a real sync
  it('keeps the rarity picked above for plain lines reopened after Cancel', () => {
    renderWith([]);
    const form = within(screen.getByRole('heading', { name: 'Add card' }).closest('section')!);
    fireEvent.change(form.getByLabelText('Rarity'), { target: { value: 'kameo-gold' } });
    pasteList('Jade, Lizard');
    expect(form.getByText(/^New: /).textContent).toBe('New: 1 Gold Kameo');
    fireEvent.click(form.getByRole('button', { name: 'Cancel' }));
    act(() => update((d) => void (d.rarities = d.rarities.filter((r) => r.id !== 'kameo-gold'))));
    fireEvent.click(form.getByRole('button', { name: 'Paste a list…' }));
    expect([form.queryByText('Skipped "Jade, Lizard": its rarity has since been removed.') != null, form.queryByText(/^New: /)]).toEqual([true, null]);
  });

  // Regression: /ship review of stale-screens-and-schedule — a character's leftover Goal of Max offered F3 on a Max rarity
  // Found by /ship on 2026-10-14
  // Value: protects=a character with its own Goal of Max (entered past F3 while its rarity tracked to F3) shows no Goal box
  // once the rarity tracks to Max, so no tap on F3 can remove it; fails_when=any goal of its own shows the box, offering
  // F3 that removes a character at F3 or above at once; why_new=review (adversarial); seam=none; no_claim=a real sync
  it("shows no Goal box for a character's own Max once its rarity tracks to Max", () => {
    renderWith([{ id: 'scorpion', name: 'Scorpion', rarityId: 'diamond', fusion: 6, goal: 'max', guest: false }]);
    expect(screen.queryByLabelText('Goal')).toBeNull();
  });

  // Generated by /ship review fixes on 2026-10-14
  // Value: protects=a character with a Realm Klash gear name (gear filed under a character rarity) gets a Goal choice, not
  // the Realm Klash label; fails_when=GoalSelect labels it Realm Klash gear though cardGoal tracks it to F3;
  // why_new=review (Red Team); seam=none; no_claim=gear under its own rarity (the Realm Klash tests)
  it("offers a Goal, not the Realm Klash label, for a character named like Realm Klash gear", () => {
    renderWith([{ id: 'sash', name: 'Shadow Sash', rarityId: 'gold', fusion: 2, guest: false }], 'cards', (s) => void (s.rarities.find((r) => r.id === 'gold')!.goal = 'threshold'));
    expect([screen.queryByText(/Realm Klash gear \(bought to/), screen.queryAllByLabelText('Goal').length > 0]).toEqual([null, true]);
  });

  // Generated by /ship test coverage audit on 2026-10-14
  // Value: protects=Realm Klash gear shows its Blood Ruby label, never a Goal choice, in its row and in Add card past F3,
  // with no threshold note, and Add keeps it tracked to max; fails_when=GoalSelect's Realm Klash branch is dropped (a
  // Goal choice that does nothing) or formGoal fixes its Goal to "Goal: Max (F10)"; why_new=only a character named like
  // Realm Klash gear is tested on screen, never the gear itself; seam=none; no_claim=the Blood Ruby plan (engine.test.ts)
  it('labels Realm Klash gear in its row and in Add card past F3, with no Goal choice', () => {
    const label = 'Realm Klash gear (bought to F10 with Blood Rubies)';
    renderWith([{ id: 'sash', name: 'Shadow Sash', rarityId: 'epic', fusion: 6, guest: false }]);
    const form = within(screen.getByRole('heading', { name: 'Add card' }).closest('section')!);
    fireEvent.change(form.getByPlaceholderText('e.g. Sub-Zero, Klassic (name, variant)'), { target: { value: 'Devastator' } });
    fireEvent.change(form.getByLabelText('Rarity'), { target: { value: 'epic' } });
    fireEvent.change(form.getByLabelText('Current level'), { target: { value: '6' } }); // F5
    expect([screen.getAllByText(label).length, form.queryByText(label) != null, form.queryByText(/^Goal: Max/), screen.queryAllByLabelText('Goal').length]).toEqual([2, true, null, 0]);
    expect(form.queryByText(/tracked only until|tracked on to/)).toBeNull();
    act(() => form.getByRole('button', { name: 'Add' }).click());
    const dev = saved().cards.find((c: { name: string }) => c.name === 'Devastator');
    expect([dev?.fusion, dev?.goal]).toEqual([6, 'max']);
  });

  // Generated by /ship review fixes on 2026-10-14
  // Value: protects=a character whose rarity tracks to Max, with no goal of its own, shows no Goal box in Add card or its
  // row; fails_when=GoalSelect shows for every character, offering a Goal Add throws away; why_new=review (testing): no
  // test checks the box is absent; seam=none; no_claim=gear (always has the box)
  // Extended by /ship test coverage audit on 2026-10-14 (a character's own Goal under a Max rarity, and Add card past F3)
  // Value: protects=a character with an F3 Goal of its own under a Max-tracked rarity shows its Goal box, so the hidden
  // override can be set back to Max, and Add card shows no fixed Goal for such a rarity at F3 or past it; fails_when=
  // GoalSelect hides every character on a Max rarity, or formGoal fixes a "Goal: Max" label where no Goal box shows;
  // why_new=the own-goal tests use an F3-tracked rarity; seam=none; no_claim=how the F3 goal got there (an older Track until)
  it('shows no Goal box for a character tracked to Max with no goal of its own', () => {
    renderWith([
      { id: 'scorpion', name: 'Scorpion', rarityId: 'diamond', fusion: 3, guest: false },
      { id: 'kitana', name: 'Kitana, Klassic', rarityId: 'diamond', fusion: 2, guest: false, goal: 'threshold' },
    ]);
    const form = within(screen.getByRole('heading', { name: 'Add card' }).closest('section')!);
    fireEvent.change(form.getByLabelText('Current level'), { target: { value: '6' } }); // F5
    expect([form.queryByLabelText('Goal'), form.queryByText(/^Goal: Max/)]).toEqual([null, null]);
    // Only Kitana's row has a box: Scorpion has no goal of its own.
    const boxes = screen.getAllByLabelText('Goal') as HTMLSelectElement[];
    expect(boxes.map((b) => b.value)).toEqual(['threshold']);
    fireEvent.change(boxes[0], { target: { value: 'max' } });
    expect([saved().cards.find((c: { id: string }) => c.id === 'kitana').goal, screen.queryByLabelText('Goal')]).toEqual([undefined, null]);
  });

  // Generated by /ship review fixes on 2026-10-14
  // Value: protects=a pasted list with a new card and a card already listed closes after Add, saving just the new one;
  // fails_when=lines skipped as already listed are counted as lines Add couldn't use, so every paste of a roster with
  // owned cards keeps the box open with Done; why_new=review (testing): every keep-open test adds a bad line or a sync;
  // seam=none, the screen as a user taps it; no_claim=a real sync
  it('closes the box after Add when the only lines left were already listed', () => {
    renderWith([{ id: 'jade', name: 'Jade, Lizard', rarityId: 'diamond', fusion: 1, guest: false }]);
    const add = pasteList('Kori Blade - Epic - F2\nJade, Lizard - Diamond - F0');
    act(() => add.click());
    expect(saved().cards.map((c: { name: string }) => c.name)).toEqual(['Jade, Lizard', 'Kori Blade']);
    expect([document.querySelector('textarea'), lastUndo?.label]).toEqual([null, 'Added 1 card']);
  });
});

// Last in the file: the catalog stays loaded once a test has downloaded it.
describe('Cards: the catalog on a screen a sync has changed', () => {
  const saved = () => JSON.parse(localStorage.getItem('mkmax:v1')!);
  // One catalog for every test here. The first one downloaded stays loaded for the rest of the file, so a test given a
  // catalog of its own would get whichever an earlier test loaded, depending on test order and -t.
  const CATALOG = {
    items: [
      { kind: 'character', name: 'Raiden, Dark', rarity: 'diamond', slug: 'raiden-dark', image: 'x.png' },
      { kind: 'character', name: 'Kitana, Klassic', rarity: 'diamond', slug: 'kitana-klassic', image: 'y.png' },
      { kind: 'character', name: 'Liu Kang, Klassic', rarity: 'diamond', slug: 'liu-kang-klassic', image: 'z.png' },
      // Listed without art, like a card the site hasn't finished.
      { kind: 'character', name: 'Shujinko, Unfinished', rarity: 'diamond', slug: 'shujinko-unfinished' },
      { kind: 'character', name: 'Kung Lao, Unfinished', rarity: 'diamond', slug: 'kung-lao-unfinished' },
    ],
  };
  const catalogResponse = () => new Response(JSON.stringify(CATALOG));
  beforeEach(() => vi.stubGlobal('fetch', (url: string) => (String(url).endsWith('catalog.json') ? Promise.resolve(catalogResponse()) : Promise.reject(new Error('offline')))));
  let store!: ReturnType<typeof useStore>;
  /** Cards with the store handed out, and saves counted from the moment it returns. */
  function renderCards(cards: ReturnType<typeof defaultState>['cards']) {
    const s = defaultState();
    s.cards = cards;
    localStorage.setItem('mkmax:v1', JSON.stringify(s));
    render(
      <StoreProvider>
        <PlanProvider>
          <Grab onRender={(x) => (store = x)} />
          <CardsView sub="cards" onSub={() => {}} />
        </PlanProvider>
      </StoreProvider>,
    );
    return vi.spyOn(SyncLoop.prototype, 'nextStamp');
  }
  const PASTED = 'https://example.invalid/pasted.png';

  // First here, so the catalog is still downloading when it starts (no earlier test in the file gets one).
  // Generated by /ship review fixes on 2026-10-13
  // Value: protects=Find images keeps an image a sync pasted on a card while the lookup ran; fails_when=the art found is
  // saved over every card looked up, replacing the image pasted on another device; why_new=no test changed a card while
  // Find images was looking; seam=fetch holds the catalog until released, a grabbed update stands in for the sync,
  // SyncLoop.nextStamp spied; no_claim=a real sync, the wiki lookup
  it('keeps an image a sync pasted while Find images was looking', async () => {
    let release: (() => void) | undefined;
    vi.stubGlobal('fetch', (url: string) =>
      String(url).endsWith('catalog.json') ? new Promise((resolve) => (release = () => resolve(catalogResponse()))) : Promise.reject(new Error('offline')),
    );
    const stamps = renderCards([{ id: 'liu', name: 'Liu Kang, Klassic', rarityId: 'diamond', fusion: 2, guest: false }]);
    fireEvent.click(screen.getByRole('button', { name: 'Find images (1)' }));
    act(() => store.update((d) => void Object.assign(d.cards[0], { imageUrl: PASTED, wikiTitle: undefined })));
    expect(release).toBeDefined(); // the catalog was still downloading
    await act(async () => release!());
    // Counted as kept, not as one to paste an image for.
    await screen.findByText('Updated 0 of 1. 1 got an image during the lookup and kept it.');
    expect(saved().cards[0]).toMatchObject({ imageUrl: PASTED });
    expect(saved().cards[0].imagePage).toBeUndefined();
    expect(stamps).toHaveBeenCalledTimes(1); // the sync stand-in only
  });

  // Generated by /ship review fixes on 2026-10-13
  // Value: protects=Find images marks an older wiki image the catalog has nothing better for as checked, and counts it
  // as not updated; fails_when=the checked branch stops saving the wiki page, so the card asks for a lookup forever,
  // or the status counts it as new art; why_new=no test had a wiki image the catalog lacks; seam=fetch serves the
  // catalog, SyncLoop.nextStamp spied; no_claim=a wiki that answers, a sync during the lookup
  it('marks an older wiki image the catalog lacks as checked, without counting it as updated', async () => {
    const stamps = renderCards([{ id: 'old', name: 'Nobody, Old', rarityId: 'diamond', fusion: 2, guest: false, imageUrl: 'old.png', wikiTitle: 'Some Page' }]);
    fireEvent.click(screen.getByRole('button', { name: 'Find images (1)' }));
    await screen.findByText(/^Updated 0 of 1\.$/);
    // From the store as drawn with the status: the save to localStorage runs in an effect that may not have run yet.
    expect(store.state.cards[0]).toMatchObject({ imageUrl: 'old.png', wikiTitle: 'Some Page', imagePage: wikiUrl('Some Page') });
    expect(stamps).toHaveBeenCalledTimes(1);
    // Checked, so it no longer counts as missing art.
    expect(screen.queryByRole('button', { name: /^Find images/ })).toBeNull();
  });

  // Generated on 2026-12-03 (/gstack-ship review of the Klash art review fix)
  // Value: protects=Find images' change has Undo, which brings back a pasted link it replaced (one that only failed for
  // a while can be replaced too), and the Undo bar says what it changed; fails_when=the lookup's update has no undo
  // label, or the label miscounts; why_new=Find images had no Undo; seam=the image's error event, the grabbed store's
  // undo stands in for App's Undo bar; no_claim=the wiki lookup
  it('lets Undo bring back a pasted link Find images replaced', async () => {
    const dead = 'https://dead.test/liu-undo.png';
    renderCards([{ id: 'liu', name: 'Liu Kang, Klassic', rarityId: 'diamond', fusion: 2, guest: false, imageUrl: dead }]);
    fireEvent.error(document.querySelector(`img[src="${dead}"]`)!);
    fireEvent.click(await screen.findByRole('button', { name: 'Find images (1)' }));
    await screen.findByText(/^Updated 1 of 1\./);
    const after = [store.state.cards[0].imageUrl !== dead, store.lastUndo?.label];
    act(() => store.undo());
    expect([...after, store.state.cards[0].imageUrl]).toEqual([true, 'Find images: new art for 1 card', dead]);
  });

  // Generated on 2026-12-04 (/gstack-ship review of the Klash art review fix)
  // Value: protects=an image address copied from a Klash pool row and pasted as a card's art loses the pool mark, so
  // it's kept offline and counted for Find images like any card art; fails_when=the Image box saves the link as pasted;
  // why_new=pool rows started marking their links; seam=none; no_claim=what the service worker keeps (pwaConfig.test.ts)
  it('takes the Klash pool mark off a pasted image link', async () => {
    renderCards([{ id: 'liu', name: 'Liu Kang, Klassic', rarityId: 'diamond', fusion: 2, guest: false }]);
    fireEvent.click(screen.getByRole('button', { name: 'Image' }));
    const art = 'https://mkmobilebase.com/storage/articles/liu.webp';
    fireEvent.change(await screen.findByPlaceholderText('Paste an image URL'), { target: { value: `${art}?klash-pool` } });
    expect(store.state.cards[0].imageUrl).toBe(art);
  });

  // Generated on 2026-12-04 (/gstack-ship review of the Klash art review fix)
  // Value: protects=an Undo offered while Find images looks (a change made meanwhile) isn't pushed off the bar: the
  // lookup's change joins it, and that Undo takes back both; fails_when=the lookup's own Undo replaces the newer one, so
  // that change can no longer be undone; why_new=Find images gained an Undo; seam=fetch holds the catalog until
  // released, a grabbed update stands in for the change; no_claim=the wiki lookup, App's Undo bar
  it('joins an Undo offered while Find images was looking, instead of replacing it', async () => {
    let release: (() => void) | undefined;
    vi.stubGlobal('fetch', (url: string) =>
      String(url).endsWith('catalog.json') ? new Promise((resolve) => (release = () => resolve(catalogResponse()))) : Promise.reject(new Error('offline')),
    );
    const dead = 'https://dead.test/liu-join.png';
    const s = defaultState();
    s.cards = [{ id: 'liu', name: 'Liu Kang, Klassic', rarityId: 'diamond', fusion: 2, guest: false, imageUrl: dead }];
    localStorage.setItem('mkmax:v1', JSON.stringify(s));
    let show!: (sub: CardsPage) => void;
    function Pages() {
      const [sub, setSub] = useState<CardsPage>('cards');
      useEffect(() => void (show = setSub), []);
      return <CardsView sub={sub} onSub={setSub} />;
    }
    render(
      <StoreProvider>
        <PlanProvider>
          <Grab onRender={(x) => (store = x)} />
          <Pages />
        </PlanProvider>
      </StoreProvider>,
    );
    fireEvent.error(document.querySelector(`img[src="${dead}"]`)!);
    fireEvent.click(await screen.findByRole('button', { name: 'Find images (1)' }));
    // The card list is hidden (Tower gear) while the other change is made, so only the store sees it.
    act(() => show('towers'));
    act(() => store.update((d) => void (d.cards[0].fusion = 3), 'Fused Liu Kang'));
    if (release) await act(async () => release!());
    await waitFor(() => expect(store.lastUndo?.label).toMatch(/^Find images/));
    act(() => show('cards'));
    const label = store.lastUndo?.label;
    act(() => store.undo());
    expect([label, store.state.cards[0].fusion, store.state.cards[0].imageUrl]).toEqual(['Find images: new art for 1 card · Fused Liu Kang', 2, dead]);
  });

  // Generated on 2026-10-26 (/ship review, pr-ci run 17)
  // Value: protects=once the catalog is loaded, Find images counts a card with older wiki art only while a tap could
  // help: not when the catalog lists it without art (only the site can), but yes when the catalog has art for it or
  // doesn't list it; fails_when=a card waiting for the site's art is counted, or a card a tap could improve is hidden;
  // why_new=the count didn't look at the catalog; seam=fetch serves the catalog, loaded before the screen opens;
  // no_claim=the count before any catalog has loaded (CardsView.coldCatalog.test.tsx)
  it('leaves a card that only the site can give art to out of the Find images count', async () => {
    const wikiArt = { fusion: 2, guest: false, rarityId: 'diamond', imageUrl: 'old.png', wikiTitle: 'Some Page' };
    // Loaded first, whatever ran before, so the first render already has it.
    await loadCatalog();
    renderCards([{ ...wikiArt, id: 'shu', name: 'Shujinko, Unfinished' }]);
    expect(screen.queryByRole('button', { name: /^Find images/ })).toBeNull();
    expect(store.state.cards[0].imagePage).toBeUndefined();
    cleanup();
    renderCards([{ ...wikiArt, id: 'raiden', name: 'Raiden, Dark' }, { ...wikiArt, id: 'nobody', name: 'Nobody, Old' }]);
    expect(screen.getByRole('button', { name: 'Find images (2)' })).toBeTruthy();
  });

  // Generated on 2026-10-26 (/ship review, pr-ci run 18)
  // Value: protects=a card the catalog lists without art whose image stopped loading is sent to the wiki lookup
  // (unreachable here) and reported as left, not as waiting with art to show; fails_when=a broken image counts as one to show while the card
  // waits; why_new=no test broke a listed card's image; seam=the image's error event; no_claim=a wiki that answers
  it('counts a card the catalog lists without art as left when its image stopped loading', async () => {
    const dead = 'https://dead.test/shujinko-run-18.png';
    renderCards([{ id: 'shu', name: 'Shujinko, Unfinished', rarityId: 'diamond', fusion: 2, guest: false, imageUrl: dead, wikiTitle: 'Some Page' }]);
    fireEvent.error(document.querySelector(`img[src="${dead}"]`)!);
    fireEvent.click(await screen.findByRole('button', { name: 'Find images (1)' }));
    await screen.findByText(
      /^Updated 0 of 1\. Couldn't reach the MK Mobile wiki \(offline\), so 1 wasn't looked up there\. Try again later\.$/,
    );
  });

  // Generated on 2026-12-03 (/gstack-ship review of the Klash art review fix)
  // Value: protects=Find images works from the dead links it started with, so an image that loads mid-lookup (which
  // takes it off the shared list) doesn't turn the lookup into marking that card as checked; fails_when=the lookup reads
  // the live list after its first wait; why_new=no test changed the list during a lookup; seam=the image's error and load
  // and the window's online event fired by hand; no_claim=a wiki that answers, the browser's own online detection
  it('keeps the dead links it started with when one loads mid-lookup', async () => {
    const dead = 'https://dead.test/nobody-online.png';
    renderCards([{ id: 'nobody', name: 'Nobody, Old', rarityId: 'diamond', fusion: 2, guest: false, imageUrl: dead, wikiTitle: 'Some Page' }]);
    fireEvent.error(document.querySelector(`img[src="${dead}"]`)!);
    fireEvent.click(await screen.findByRole('button', { name: 'Find images (1)' }));
    // Back online the image tries again and this time loads, mid-lookup: the shared list forgets it.
    act(() => void window.dispatchEvent(new Event('online')));
    act(() => void document.querySelector(`img[src="${dead}"]`)!.dispatchEvent(new Event('load')));
    await screen.findByText(
      /^Updated 0 of 1\. Couldn't reach the MK Mobile wiki \(offline\), so 1 wasn't looked up there\. Try again later\.$/,
    );
    expect(store.state.cards[0].imagePage).toBeUndefined();
  });

  // Generated on 2026-10-26 (/ship review, pr-ci run 17)
  // Value: protects=wiki art found for a card the catalog lists without art is saved without marking the card as
  // checked, so the site's art replaces it once the site adds it; fails_when=the wiki art gets its wiki page (the card
  // stops wanting the site's art) or isn't saved; why_new=no test had the wiki answer for a listed card; seam=fetch
  // answers the wiki's page lookup; no_claim=the wiki's other lookups (search, gear lists)
  it('saves wiki art for a card the catalog lists without art, still waiting for the site', async () => {
    const page = { title: 'Shujinko/Unfinished', thumbnail: { source: 'https://wiki.test/shu.png' } };
    vi.stubGlobal('fetch', (url: string) =>
      String(url).endsWith('catalog.json')
        ? Promise.resolve(catalogResponse())
        : String(url).includes('pageimages')
          ? Promise.resolve(new Response(JSON.stringify({ query: { pages: { 1: page } } })))
          : Promise.reject(new Error('offline')),
    );
    renderCards([{ id: 'shu', name: 'Shujinko, Unfinished', rarityId: 'diamond', fusion: 2, guest: false }]);
    fireEvent.click(screen.getByRole('button', { name: 'Find images (1)' }));
    await screen.findByText(/^Updated 1 of 1\. 1 is on MK Mobile Base without art yet/);
    expect(store.state.cards[0]).toMatchObject({ imageUrl: 'https://wiki.test/shu.png', wikiTitle: 'Shujinko/Unfinished' });
    expect(store.state.cards[0].imagePage).toBeUndefined();
  });

  // Generated on 2026-10-26 (/ship coverage, pr-ci run 19)
  // Value: protects=Find images says how many cards wait for the site's art in the plural ("2 are ... and get it");
  // fails_when=the plural branch says "1 is" or drops the count; why_new=every waiting test here and in
  // CardsView.coldCatalog.test.tsx had one card; seam=fetch serves the catalog and answers the wiki's page lookup;
  // no_claim=the wiki's other lookups (search, gear lists)
  it('says how many cards wait for the site to add art in the plural', async () => {
    const pages = {
      1: { title: 'Shujinko/Unfinished', thumbnail: { source: 'https://wiki.test/shu.png' } },
      2: { title: 'Kung Lao/Unfinished', thumbnail: { source: 'https://wiki.test/lao.png' } },
    };
    vi.stubGlobal('fetch', (url: string) =>
      String(url).endsWith('catalog.json')
        ? Promise.resolve(catalogResponse())
        : String(url).includes('pageimages')
          ? Promise.resolve(new Response(JSON.stringify({ query: { pages } })))
          : Promise.reject(new Error('offline')),
    );
    renderCards([
      { id: 'shu', name: 'Shujinko, Unfinished', rarityId: 'diamond', fusion: 2, guest: false },
      { id: 'lao', name: 'Kung Lao, Unfinished', rarityId: 'diamond', fusion: 2, guest: false },
    ]);
    fireEvent.click(screen.getByRole('button', { name: 'Find images (2)' }));
    await screen.findByText(
      'Updated 2 of 2. 2 are on MK Mobile Base without art yet and get it once the site adds it.',
    );
  });

  // Generated on 2026-10-26 (/ship coverage audit, pr-ci run 18)
  // Value: protects=a card the catalog lists without art that ends with no art at all (wiki unreachable) is reported as
  // one left to look up, not also as one waiting with art to show; fails_when=every card the catalog lists without art
  // is counted as waiting, so the status says it gets art later and that it wasn't looked up; why_new=the broken-image
  // test starts from an image and the wiki-art test finds one, while this card never had one; seam=fetch serves the
  // catalog and fails the wiki; no_claim=a wiki that answers
  it('counts a card the catalog lists without art as left, not waiting, when it has no art to show', async () => {
    renderCards([{ id: 'shu', name: 'Shujinko, Unfinished', rarityId: 'diamond', fusion: 2, guest: false }]);
    fireEvent.click(screen.getByRole('button', { name: 'Find images (1)' }));
    await screen.findByText(
      /^Updated 0 of 1\. Couldn't reach the MK Mobile wiki \(offline\), so 1 wasn't looked up there\. Try again later\.$/,
    );
    expect(store.state.cards[0].imageUrl).toBeUndefined();
  });

  // Generated on 2026-10-26 (/ship review, pr-ci run 18)
  // Value: protects=the wiki-unreachable message says "weren't" for more than one card; fails_when=it always says
  // "wasn't" or flips the count it switches on; why_new=every test here left one card; seam=fetch serves the catalog
  // and fails the wiki; no_claim=none beyond protects
  it('says how many cards were not looked up on the wiki in the plural', async () => {
    renderCards([
      { id: 'a', name: 'Nobody, Here', rarityId: 'diamond', fusion: 2, guest: false },
      { id: 'b', name: 'Nobody, There', rarityId: 'diamond', fusion: 2, guest: false },
    ]);
    fireEvent.click(screen.getByRole('button', { name: 'Find images (2)' }));
    await screen.findByText("Updated 0 of 2. Couldn't reach the MK Mobile wiki (offline), so 2 weren't looked up there. Try again later.");
  });

  // Generated by /ship test coverage audit on 2026-10-14
  // Value: protects=Find images reports a card a sync gave an image during the wiki lookup as kept, not as one left to
  // look up; fails_when=the cards left are counted from the cards looked up, not the save, so it says 2 weren't looked up;
  // why_new=the test above has the card found, so nothing is left; seam=fetch holds the wiki until failed, a grabbed
  // update stands in for the sync; no_claim=a real sync, a wiki that answers
  it('counts a card a sync gave an image during the wiki lookup as kept, not as one left', async () => {
    let failWiki: (() => void) | undefined;
    vi.stubGlobal('fetch', (url: string) =>
      String(url).endsWith('catalog.json') ? Promise.resolve(catalogResponse()) : new Promise((_, reject) => (failWiki = () => reject(new Error('offline')))),
    );
    renderCards([
      { id: 'a', name: 'Nobody, Here', rarityId: 'diamond', fusion: 2, guest: false },
      { id: 'b', name: 'Nobody, There', rarityId: 'diamond', fusion: 2, guest: false },
    ]);
    fireEvent.click(screen.getByRole('button', { name: 'Find images (2)' }));
    await waitFor(() => expect(failWiki).toBeDefined()); // the catalog had neither, so the wiki is asked
    act(() => store.update((d) => void (d.cards.find((c) => c.id === 'a')!.imageUrl = PASTED)));
    await act(async () => failWiki!());
    await screen.findByText(
      "Updated 0 of 2. 1 got an image during the lookup and kept it. Couldn't reach the MK Mobile wiki (offline), so 1 wasn't looked up there. Try again later.",
    );
    expect(saved().cards.map((c: { id: string; imageUrl?: string }) => [c.id, c.imageUrl ?? null])).toEqual([['a', PASTED], ['b', null]]);
  });

  // Generated by /ship test coverage audit on 2026-10-14
  // Value: protects=Find images reports several cards a sync gave images during the lookup in the plural; fails_when=the
  // plural wording breaks (reads "2 got an image ... kept it") or they're counted as left to look up; why_new=the tests
  // above only have one card kept, so the plural branch never ran; seam=fetch holds the wiki until failed, a grabbed
  // update stands in for the sync; no_claim=a real sync, a wiki that answers
  it('says how many cards a sync gave images during the lookup when there are several', async () => {
    let failWiki: (() => void) | undefined;
    vi.stubGlobal('fetch', (url: string) =>
      String(url).endsWith('catalog.json') ? Promise.resolve(catalogResponse()) : new Promise((_, reject) => (failWiki = () => reject(new Error('offline')))),
    );
    renderCards([
      { id: 'a', name: 'Nobody, Here', rarityId: 'diamond', fusion: 2, guest: false },
      { id: 'b', name: 'Nobody, There', rarityId: 'diamond', fusion: 2, guest: false },
    ]);
    fireEvent.click(screen.getByRole('button', { name: 'Find images (2)' }));
    await waitFor(() => expect(failWiki).toBeDefined());
    act(() => store.update((d) => void d.cards.forEach((c) => (c.imageUrl = PASTED))));
    await act(async () => failWiki!());
    // Both kept, and none left to look up, so nothing about the wiki being offline.
    await screen.findByText(/^Updated 0 of 2\. 2 got images during the lookup and kept them\.$/);
  });

  // Regression: /ship review of stale-screens-and-schedule — Find images counted a card a sync deleted in its total
  // Found by /ship on 2026-10-14
  // Value: protects=Find images counts only the cards still saved after its lookup, so a card a sync deleted isn't in the
  // total; fails_when=the total is the cards it set out to look up, reading "of 2" with one gone; why_new=review
  // (adversarial); seam=fetch holds the wiki until failed, a grabbed update stands in for the sync; no_claim=a real sync
  it("leaves a card a sync deleted during the wiki lookup out of Find images' total", async () => {
    let failWiki: (() => void) | undefined;
    vi.stubGlobal('fetch', (url: string) =>
      String(url).endsWith('catalog.json') ? Promise.resolve(catalogResponse()) : new Promise((_, reject) => (failWiki = () => reject(new Error('offline')))),
    );
    renderCards([
      { id: 'a', name: 'Nobody, Here', rarityId: 'diamond', fusion: 2, guest: false },
      { id: 'b', name: 'Nobody, There', rarityId: 'diamond', fusion: 2, guest: false },
    ]);
    fireEvent.click(screen.getByRole('button', { name: 'Find images (2)' }));
    await waitFor(() => expect(failWiki).toBeDefined()); // the catalog had neither, so the wiki is asked
    act(() => store.update((d) => void (d.cards = d.cards.filter((c) => c.id !== 'a'))));
    await act(async () => failWiki!());
    await screen.findByText("Updated 0 of 1. Couldn't reach the MK Mobile wiki (offline), so 1 wasn't looked up there. Try again later.");
  });

  // Generated by /ship review fixes on 2026-10-13
  // Value: protects=Find images that finds no art (not in the catalog, wiki offline) saves nothing; fails_when=the save
  // after the lookup runs even with nothing to write, stamping and syncing a change that never happened; why_new=no test
  // counted the saves of a lookup that found nothing; seam=fetch serves the catalog and fails the wiki,
  // SyncLoop.nextStamp spied; no_claim=a wiki that answers
  it('saves nothing when Find images finds no art', async () => {
    const stamps = renderCards([{ id: 'nobody', name: 'Nobody, Nowhere', rarityId: 'diamond', fusion: 2, guest: false }]);
    fireEvent.click(screen.getByRole('button', { name: 'Find images (1)' }));
    await screen.findByText(/Couldn't reach the MK Mobile wiki/);
    expect(saved().cards[0].imageUrl).toBeUndefined();
    expect(stamps).not.toHaveBeenCalled();
  });

  // Regression: /ship review of stale-screens-and-schedule — the batch Undo label counted cards a sync had answered
  // Found by /ship on 2026-10-13
  // Value: protects=Use the site's for all, after a sync fixed one card, changes and names only the other; fails_when=
  // the label is built from every fix on screen, so Undo names a card this tap didn't change; why_new=review (testing);
  // seam=fetch serves the catalog, a grabbed store stands in for the sync; no_claim=a real sync
  it("names only the cards it changed in Use the site's for all's Undo", async () => {
    renderCards([
      { id: 'raiden', name: 'Raiden, Dark', rarityId: 'gold', fusion: 2, guest: false, imageUrl: 'x.png' },
      { id: 'kitana', name: 'Kitana, Klassic', rarityId: 'gold', fusion: 2, guest: false, imageUrl: 'y.png' },
    ]);
    const all = await screen.findByRole('button', { name: "Use the site's for all" });
    act(() => {
      store.update((d) => void (d.cards[0].rarityId = 'diamond'));
      all.click();
    });
    expect(saved().cards.map((c: { rarityId: string }) => c.rarityId)).toEqual(['diamond', 'diamond']);
    expect(store.lastUndo?.label).toBe('Changed the rarity of Kitana, Klassic');
  });

  // Generated by /ship review fixes on 2026-10-13
  // Value: protects=Keep mine for all, after a sync answered one card, keeps and names only the other in its Undo;
  // fails_when=keepRarities builds the label from every fix on screen, naming a card this tap didn't change; why_new=
  // only Use the site's for all's label was tested; seam=fetch serves the catalog, a grabbed store stands in for the
  // sync; no_claim=a real sync
  it("names only the cards it kept in Keep mine for all's Undo", async () => {
    renderCards([
      { id: 'raiden', name: 'Raiden, Dark', rarityId: 'gold', fusion: 2, guest: false, imageUrl: 'x.png' },
      { id: 'kitana', name: 'Kitana, Klassic', rarityId: 'gold', fusion: 2, guest: false, imageUrl: 'y.png' },
    ]);
    const all = await screen.findByRole('button', { name: 'Keep mine for all' });
    act(() => {
      store.update((d) => void (d.cards[0].keptRarity = 'diamond'));
      all.click();
    });
    expect(saved().cards.map((c: { rarityId: string; keptRarity?: string }) => [c.rarityId, c.keptRarity])).toEqual([['gold', 'diamond'], ['gold', 'diamond']]);
    expect(store.lastUndo?.label).toBe('Kept your rarity for Kitana, Klassic');
  });

  // Regression: /review of stale-screens-and-schedule — rarity answers saved again when a sync had already made them
  // Found by /review on 2026-10-13
  // Value: protects=Use the site's and Keep mine save nothing when a sync already gave the card that rarity or that
  // answer; fails_when=they return noChange only for a removed card, so an answer already in place stamps and syncs
  // again; why_new=review (Red Team); seam=fetch serves the catalog, a grabbed update stands in for the sync,
  // SyncLoop.nextStamp spied; no_claim=a real sync, the Undo label
  it("saves nothing for Use the site's or Keep mine when a sync already did it", async () => {
    const stamps = renderCards([{ id: 'raiden', name: 'Raiden, Dark', rarityId: 'gold', fusion: 2, guest: false, imageUrl: 'x.png' }]);
    const useSite = await screen.findByRole('button', { name: "Use the site's" });
    const keep = screen.getByRole('button', { name: 'Keep mine' });
    stamps.mockClear();
    // All in one act, so both buttons are still on screen for their taps. Each answer is one the other device already
    // gave the other way round: Keep mine after it used the site's rarity, and the site's after it kept the card's.
    act(() => {
      store.update((d) => void (d.cards[0].rarityId = 'diamond'));
      keep.click();
      store.update((d) => void Object.assign(d.cards[0], { rarityId: 'gold', keptRarity: 'diamond' }));
      useSite.click();
    });
    expect(saved().cards[0]).toMatchObject({ rarityId: 'gold', keptRarity: 'diamond' });
    expect(stamps).toHaveBeenCalledTimes(2); // the two sync stand-ins only
  });

  // Generated by /ship review fixes on 2026-10-13
  // Value: protects=Use the site's saves nothing when a sync removed the rarity the site gives; fails_when=the card is
  // moved to the removed rarity, hidden on every device with no way to delete it; why_new=the tests above cover answers
  // a sync already gave, not a rarity it removed; seam=fetch serves the catalog, a grabbed update stands in for the sync,
  // SyncLoop.nextStamp spied; no_claim=a real sync, Use the site's for all
  it("saves nothing for Use the site's when a sync removed the site's rarity", async () => {
    const stamps = renderCards([{ id: 'raiden', name: 'Raiden, Dark', rarityId: 'gold', fusion: 2, guest: false, imageUrl: 'x.png' }]);
    const useSite = await screen.findByRole('button', { name: "Use the site's" });
    act(() => {
      store.update((d) => void (d.rarities = d.rarities.filter((r) => r.id !== 'diamond')));
      useSite.click();
    });
    expect(saved().cards[0].rarityId).toBe('gold');
    expect(stamps).toHaveBeenCalledTimes(1); // the sync stand-in only
  });

  // Regression: /review of stale-screens-and-schedule — switching back to Cards reloaded art that had failed to load
  // Found by /review on 2026-10-13
  // Value: protects=a card whose art failed shows its initials again after the Cards tab switches to Tower gear and back;
  // fails_when=the thumbnail resets its failed state each time the hidden page is shown, asking for the dead URL again;
  // why_new=review (adversarial, after the switch to Activity); seam=the img's error event is fired by hand;
  // no_claim=the browser's own image cache
  it('keeps showing initials for art that failed, after switching pages', async () => {
    const s = defaultState();
    s.cards = [{ id: 'kitana', name: 'Kitana', rarityId: 'gold', fusion: 2, guest: false, imageUrl: 'https://example.invalid/kitana.png' }];
    localStorage.setItem('mkmax:v1', JSON.stringify(s));
    const page = (sub: 'cards' | 'towers') => (
      <StoreProvider>
        <PlanProvider>
          <CardsView sub={sub} onSub={() => {}} />
        </PlanProvider>
      </StoreProvider>
    );
    const { container, rerender } = render(page('cards'));
    const art = () => container.querySelector('img[src="https://example.invalid/kitana.png"]');
    act(() => void art()!.dispatchEvent(new Event('error')));
    expect(art()).toBeNull();
    rerender(page('towers'));
    rerender(page('cards'));
    await act(async () => {});
    expect(art()).toBeNull();
  });

  // Regression: /ship review of stale-screens-and-schedule — a Delete tapped once stayed armed across a page switch
  // Found by /ship on 2026-10-14
  // Value: protects=a card's Delete tapped once is back to Delete after the Cards tab spends 3 seconds on Tower gear, and a
  // tap then arms it again rather than deleting; fails_when=hiding the page only stops the 3-second timer, so it comes
  // back armed and one tap deletes; why_new=review (adversarial, then /ship QA in a browser); seam=Date.now spied for the
  // time hidden; no_claim=React deferring a state update made while hidden (seen in the browser, not in jsdom)
  it('disarms a Delete tapped once when the page switches away for 3 seconds and back', async () => {
    const s = defaultState();
    s.cards = [{ id: 'kitana', name: 'Kitana', rarityId: 'gold', fusion: 2, guest: false }];
    localStorage.setItem('mkmax:v1', JSON.stringify(s));
    const page = (sub: 'cards' | 'towers') => (
      <StoreProvider>
        <PlanProvider>
          <CardsView sub={sub} onSub={() => {}} />
        </PlanProvider>
      </StoreProvider>
    );
    const { rerender } = render(page('cards'));
    fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
    expect(screen.queryByRole('button', { name: 'Tap again to confirm' })).not.toBeNull();
    rerender(page('towers'));
    const later = Date.now() + 4000;
    vi.spyOn(Date, 'now').mockReturnValue(later);
    rerender(page('cards'));
    await act(async () => {});
    expect(screen.queryByRole('button', { name: 'Tap again to confirm' })).toBeNull();
    // A tap now arms it again: the card stays.
    fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
    expect(JSON.parse(localStorage.getItem('mkmax:v1')!).cards.map((c: { id: string }) => c.id)).toEqual(['kitana']);
    expect(screen.queryByRole('button', { name: 'Tap again to confirm' })).not.toBeNull();
  });

  // Regression: /ship review of stale-screens-and-schedule — a rename left open across a page switch stayed open
  // Found by /ship on 2026-10-14
  // Value: protects=a rename left open while the Cards tab showed Tower gear is finished when Cards is shown again, a
  // cleared name going back and a typed one kept; fails_when=hiding the page doesn't blur the box, so it comes back open
  // (empty, for a cleared name) with nothing to finish it; why_new=review (adversarial); seam=rerender switches the page
  // as App does; no_claim=a real blur, React deferring a state update made while hidden (seen in the browser, not jsdom)
  it('finishes a rename left open when the page switches away and back', async () => {
    const s = defaultState();
    s.cards = [{ id: 'kitana', name: 'Kitana', rarityId: 'gold', fusion: 2, guest: false }];
    localStorage.setItem('mkmax:v1', JSON.stringify(s));
    const page = (sub: 'cards' | 'towers') => (
      <StoreProvider>
        <PlanProvider>
          <CardsView sub={sub} onSub={() => {}} />
        </PlanProvider>
      </StoreProvider>
    );
    const name = () => JSON.parse(localStorage.getItem('mkmax:v1')!).cards.map((c: { name: string }) => c.name);
    const { rerender } = render(page('cards'));
    // Typed a step at a time, as on a keyboard: each step that isn't blank is saved as it's typed.
    const renameAndSwitch = async (...steps: string[]) => {
      fireEvent.click(screen.getByTitle('Tap to rename'));
      // The rename box opens focused, and stays the same box while it's typed in.
      const box = document.activeElement as HTMLInputElement;
      for (const text of steps) fireEvent.change(box, { target: { value: text } });
      rerender(page('towers'));
      rerender(page('cards'));
      await act(async () => {});
    };

    // A cleared name goes back, though the "K" typed on the way was saved.
    await renameAndSwitch('K', '');
    expect([screen.queryByTitle('Tap to rename')?.textContent, name()]).toEqual(['Kitana', ['Kitana']]);

    // A typed name is kept, without the space it was saved with while typing.
    await renameAndSwitch('Kitana, Klassic ');
    expect([screen.queryByTitle('Tap to rename')?.textContent, name()]).toEqual(['Kitana, Klassic', ['Kitana, Klassic']]);
  });

  // Generated by /ship test coverage audit on 2026-10-14
  // Value: protects=a rename left open while Cards showed Tower gear, whose card a sync deleted meanwhile, is dropped when
  // Cards is shown again, without a throw and without bringing the card back; fails_when=finishing the rename looks the
  // card up and reads its name without checking it's still there, so showing Cards throws; why_new=the test above keeps
  // its card; seam=rerender switches the page as App does, a grabbed update stands in for the sync, React's error log
  // silenced; no_claim=a real sync, a real blur
  it('drops a rename left open across a page switch when a sync deleted its card meanwhile', async () => {
    const s = defaultState();
    s.cards = [
      { id: 'kitana', name: 'Kitana', rarityId: 'gold', fusion: 2, guest: false },
      { id: 'jade', name: 'Jade', rarityId: 'gold', fusion: 1, guest: false },
    ];
    localStorage.setItem('mkmax:v1', JSON.stringify(s));
    let update!: ReturnType<typeof useStore>['update'];
    const page = (sub: 'cards' | 'towers') => (
      <StoreProvider>
        <PlanProvider>
          <Grab onRender={(store) => (update = store.update)} />
          <CardsView sub={sub} onSub={() => {}} />
        </PlanProvider>
      </StoreProvider>
    );
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const { rerender } = render(page('cards'));
    fireEvent.click(screen.getAllByTitle('Tap to rename').find((b) => b.textContent === 'Kitana')!);
    fireEvent.change(document.activeElement!, { target: { value: 'Kitana, Klassic' } });
    rerender(page('towers'));
    act(() => update((d) => void (d.cards = d.cards.filter((c) => c.id !== 'kitana'))));
    rerender(page('cards'));
    await act(async () => {});
    expect([screen.queryAllByTitle('Tap to rename').map((b) => b.textContent), saved().cards.map((c: { name: string }) => c.name)]).toEqual([['Jade'], ['Jade']]);
  });

  // Regression: /ship review of stale-screens-and-schedule — finishing a rename saved its name over one a sync brought in
  // Found by /ship on 2026-10-14
  // Value: protects=a rename opened and left untouched, or finished by a blur, keeps the name a sync brought in while it
  // was open, and its box is closed when Cards is shown again; fails_when=finishing the rename saves the box's text (the
  // old name) whenever it differs from the card's, so another device's rename is undone; why_new=review (adversarial);
  // seam=rerender switches the page as App does, a grabbed update stands in for the sync; no_claim=a real sync, Enter
  it('keeps a name a sync brought in while a rename was open, across a page switch and on a blur', async () => {
    const s = defaultState();
    s.cards = [{ id: 'kitana', name: 'Kitana', rarityId: 'gold', fusion: 2, guest: false }];
    localStorage.setItem('mkmax:v1', JSON.stringify(s));
    let update!: ReturnType<typeof useStore>['update'];
    const page = (sub: 'cards' | 'towers') => (
      <StoreProvider>
        <PlanProvider>
          <Grab onRender={(store) => (update = store.update)} />
          <CardsView sub={sub} onSub={() => {}} />
        </PlanProvider>
      </StoreProvider>
    );
    const name = () => saved().cards.map((c: { name: string }) => c.name);
    const { rerender } = render(page('cards'));
    // Tapped only: nothing typed in the box.
    fireEvent.click(screen.getByTitle('Tap to rename'));
    act(() => update((d) => void (d.cards[0].name = 'Kitana, Klassic')));
    rerender(page('towers'));
    rerender(page('cards'));
    await act(async () => {});
    // The name to tap is back in place of the box.
    expect([name(), screen.queryByTitle('Tap to rename')?.textContent]).toEqual([['Kitana, Klassic'], 'Kitana, Klassic']);

    // The same on a blur.
    fireEvent.click(screen.getByTitle('Tap to rename'));
    const box = document.activeElement as HTMLInputElement;
    act(() => update((d) => void (d.cards[0].name = 'Kitana, Elder')));
    fireEvent.blur(box);
    expect([name(), box.isConnected, screen.queryByTitle('Tap to rename')?.textContent]).toEqual([['Kitana, Elder'], false, 'Kitana, Elder']);

    // And after typing: the typed name was saved, but the one the sync brought in over it stands.
    fireEvent.click(screen.getByTitle('Tap to rename'));
    const typed = document.activeElement as HTMLInputElement;
    fireEvent.change(typed, { target: { value: 'Kitana, E' } });
    act(() => update((d) => void (d.cards[0].name = 'Kitana, Klassic')));
    fireEvent.blur(typed);
    expect(name()).toEqual(['Kitana, Klassic']);
  });

  // Regression: /ship review of stale-screens-and-schedule — a rename left open when leaving the Cards tab wasn't finished
  // Found by /ship on 2026-10-14
  // Value: protects=leaving the Cards tab with a rename open finishes it, a cleared name going back and a typed one saved
  // without its trailing space; fails_when=only showing the page again finishes a rename, so leaving the tab keeps the
  // "K" typed on the way to clearing it, or the space; why_new=review (adversarial); seam=rerender drops CardsView inside
  // the store as App does on a tab switch; no_claim=a real blur, the store unmounting with it
  it('finishes a rename left open when leaving the Cards tab', () => {
    const s = defaultState();
    s.cards = [{ id: 'kitana', name: 'Kitana', rarityId: 'gold', fusion: 2, guest: false }];
    localStorage.setItem('mkmax:v1', JSON.stringify(s));
    const page = (show: boolean) => (
      <StoreProvider>
        <PlanProvider>{show && <CardsView sub="cards" onSub={() => {}} />}</PlanProvider>
      </StoreProvider>
    );
    const name = () => saved().cards.map((c: { name: string }) => c.name);
    const { rerender } = render(page(true));
    const renameAndLeave = (...steps: string[]) => {
      rerender(page(true));
      fireEvent.click(screen.getByTitle('Tap to rename'));
      const box = document.activeElement as HTMLInputElement;
      for (const text of steps) fireEvent.change(box, { target: { value: text } });
      rerender(page(false));
    };

    // A cleared name goes back, though the "K" typed on the way was saved.
    renameAndLeave('K', '');
    expect(name()).toEqual(['Kitana']);

    // A typed name is saved without its trailing space.
    renameAndLeave('Kitana, Elder ');
    expect(name()).toEqual(['Kitana, Elder']);
  });

  // Generated by /ship review fixes on 2026-10-14
  // Value: protects=Enter (the phone keyboard's Done) finishes a rename as a blur does: a cleared name goes back, a typed
  // one is saved trimmed, and the box closes; fails_when=Enter just closes the box, keeping the "K" typed on the way to
  // clearing it, or the trailing space; why_new=review (testing): the rename tests finish by blur or a page switch;
  // seam=none, the screen as a user taps it; no_claim=a real keyboard
  it('finishes a rename with Enter, trimming it and bringing back a cleared name', () => {
    const s = defaultState();
    s.cards = [{ id: 'kitana', name: 'Kitana', rarityId: 'gold', fusion: 2, guest: false }];
    localStorage.setItem('mkmax:v1', JSON.stringify(s));
    render(
      <StoreProvider>
        <PlanProvider>
          <CardsView sub="cards" onSub={() => {}} />
        </PlanProvider>
      </StoreProvider>,
    );
    const name = () => saved().cards.map((c: { name: string }) => c.name);
    const renameAndEnter = (...steps: string[]) => {
      fireEvent.click(screen.getByTitle('Tap to rename'));
      const box = document.activeElement as HTMLInputElement;
      for (const text of steps) fireEvent.change(box, { target: { value: text } });
      fireEvent.keyDown(box, { key: 'Enter' });
      return box;
    };

    renameAndEnter('K', '');
    expect([name(), screen.queryByTitle('Tap to rename')?.textContent]).toEqual([['Kitana'], 'Kitana']);

    const box = renameAndEnter('Kitana, Elder ');
    expect([name(), box.isConnected]).toEqual([['Kitana, Elder'], false]);
  });
});

describe('Cards: the Owned filter', () => {
  // Value: protects=the Owned filter lists only cards not owned (or owned), with counts that follow the other filters;
  // fails_when=it lists the wrong cards or its counts ignore the rarity filter; why_new=the filter is new; seam=none
  it('lists cards not owned or owned, counted with the other filters', () => {
    const s = defaultState();
    s.cards = [
      { id: 'a', name: 'Scorpion', rarityId: 'diamond', fusion: 3, guest: false },
      { id: 'b', name: 'Sub-Zero', rarityId: 'diamond', fusion: 0, guest: false },
      { id: 'c', name: 'Kori Blade', rarityId: 'epic', fusion: 0, guest: false },
    ];
    localStorage.setItem('mkmax:v1', JSON.stringify(s));
    render(
      <StoreProvider>
        <PlanProvider>
          <CardsView sub="cards" onSub={() => {}} />
        </PlanProvider>
      </StoreProvider>,
    );
    const names = () => screen.queryAllByTitle('Tap to rename').map((e) => e.textContent);
    const owned = screen.getByLabelText('Filter by owned') as HTMLSelectElement;
    fireEvent.change(owned, { target: { value: 'unowned' } });
    expect([names(), [...owned.options].map((o) => o.textContent)]).toEqual([['Sub-Zero', 'Kori Blade'], ['Owned or not (3)', 'Not owned (2)', 'Owned (1)', 'Needs copies (3)', 'All copies waiting (0)']]);
    // Extended by /ship test coverage audit on 2026-10-19
    // Value: protects=the rarity and source options count only the cards the Owned filter lists; fails_when=rarityCount or
    // sourceCount drops the Owned filter, so "All rarities" reads 3 while 2 are listed; why_new=the test read the Owned
    // options only; seam=none; no_claim=the counts' other filters (earlier tests)
    const options = (label: RegExp) => [...(screen.getByDisplayValue(label) as HTMLSelectElement).options].slice(0, 1).map((o) => o.textContent);
    expect([options(/^All rarities/), options(/^Any source/)]).toEqual([['All rarities (2)'], ['Any source (2)']]);
    fireEvent.change(screen.getByDisplayValue(/^All rarities/), { target: { value: 'diamond' } });
    expect([names(), [...owned.options].map((o) => o.textContent)]).toEqual([['Sub-Zero'], ['Owned or not (2)', 'Not owned (1)', 'Owned (1)', 'Needs copies (2)', 'All copies waiting (0)']]);
    // Changed by /ship review fixes on 2026-10-18: a card tapped to owned stays listed (so it can be tapped back) until
    // the filter changes. Changed by /ship review fixes on 2026-10-19 (user decision D2, run 5): the option picked counts
    // it too, so "Not owned" matches the rows shown, while "Owned" already counts it as owned.
    act(() => screen.getByRole('button', { name: 'Raise level' }).click());
    expect([names(), [...owned.options].map((o) => o.textContent)]).toEqual([['Sub-Zero'], ['Owned or not (2)', 'Not owned (1)', 'Owned (2)', 'Needs copies (2)', 'All copies waiting (0)']]);
    // The rarity and source options count the kept card too: Sub-Zero, and for rarities Kori Blade, still not owned.
    const first = (start: string) => [...document.querySelectorAll('option')].find((o) => o.textContent!.startsWith(start))!.textContent;
    expect([first('All rarities'), first('Any source')]).toEqual(['All rarities (2)', 'Any source (1)']);
    fireEvent.change(owned, { target: { value: 'owned' } });
    fireEvent.change(owned, { target: { value: 'unowned' } });
    expect(names()).toEqual([]);
  });

  // Generated by /ship test coverage audit on 2026-10-18
  // Value: protects=a card tapped to owned under the Not owned filter stays listed only until a new search, which starts
  // afresh and leaves it out; fails_when=the search box stops clearing the tapped cards, so a card no longer matching the
  // filter stays listed under it for good; why_new=the test above clears them by changing the filter only; seam=none;
  // no_claim=the rarity and source filters (they don't clear them)
  it('leaves out a card tapped to owned once a new search is typed', () => {
    const s = defaultState();
    s.cards = [
      { id: 'a', name: 'Scorpion', rarityId: 'diamond', fusion: 0, guest: false },
      { id: 'b', name: 'Sub-Zero', rarityId: 'diamond', fusion: 0, guest: false },
    ];
    localStorage.setItem('mkmax:v1', JSON.stringify(s));
    render(
      <StoreProvider>
        <PlanProvider>
          <CardsView sub="cards" onSub={() => {}} />
        </PlanProvider>
      </StoreProvider>,
    );
    const saved = () => JSON.parse(localStorage.getItem('mkmax:v1')!);
    const names = () => screen.queryAllByTitle('Tap to rename').map((e) => e.textContent);
    fireEvent.change(screen.getByLabelText('Filter by owned'), { target: { value: 'unowned' } });
    act(() => screen.getAllByRole('button', { name: 'Raise level' })[1].click());
    expect([saved().cards.map((c: { fusion: number }) => c.fusion), names()]).toEqual([[0, 1], ['Scorpion', 'Sub-Zero']]);
    fireEvent.change(screen.getByPlaceholderText('Search…'), { target: { value: 's' } });
    expect(names()).toEqual(['Scorpion']);
  });
});

describe('Cards: the Maxed record', () => {
  let lastUndo: ReturnType<typeof useStore>['lastUndo'] = null;
  let undo!: ReturnType<typeof useStore>['undo'];
  function renderWith(tweak: (s: ReturnType<typeof defaultState>) => void) {
    const s = defaultState();
    tweak(s);
    localStorage.setItem('mkmax:v1', JSON.stringify(s));
    render(
      <StoreProvider>
        <PlanProvider>
          <Grab onRender={(store) => ((lastUndo = store.lastUndo), (undo = store.undo))} />
          <CardsView sub="cards" onSub={() => {}} />
        </PlanProvider>
      </StoreProvider>,
    );
  }
  const saved = () => JSON.parse(localStorage.getItem('mkmax:v1')!);
  afterEach(() => vi.useRealTimers());

  // Generated by /ship test coverage audit on 2026-10-18; changed by /ship review fixes (cycle 3) on 2026-10-18
  // Value: protects=Add card refuses a card on the record at any level (rarity and name in any order) and says why, and
  // Paste a list skips it, plain or with a level, naming it; fails_when=a maxed card is listed again, or comes off the
  // record, without a Stage; why_new=engine.test.ts tests the rule, not the screens; seam=none; no_claim=the pack editor
  it('refuses a card on the record in Add card and skips it in Paste a list, at any level', () => {
    renderWith(
      (s) =>
        (s.maxed = [
          { name: 'Raiden, Dark', rarityId: 'diamond' },
          { name: 'Jade, Lizard', rarityId: 'diamond' },
          { name: 'Kori Blade', rarityId: 'epic' },
        ]),
    );
    const form = within(screen.getByRole('heading', { name: 'Add card' }).closest('section')!);
    fireEvent.change(form.getByPlaceholderText('e.g. Sub-Zero, Klassic (name, variant)'), { target: { value: 'Dark Raiden' } });
    fireEvent.change(form.getByLabelText('Current level'), { target: { value: '3' } });
    const add = form.getByRole('button', { name: 'Add' }) as HTMLButtonElement;
    expect([add.disabled, form.queryByText(/on your Maxed record. Remove it from Maxed first/) != null]).toEqual([true, true]);
    // At its top level too, with only the Maxed note: picking a lower level wouldn't add it either.
    fireEvent.change(form.getByLabelText('Current level'), { target: { value: '11' } });
    expect([add.disabled, form.queryByText(/would be done at once/), form.queryByText(/on your Maxed record/) != null]).toEqual([true, null, true]);
    fireEvent.click(form.getByRole('button', { name: 'Paste a list…' }));
    fireEvent.change(document.querySelector('textarea')!, { target: { value: 'Jade, Lizard\nRaiden, Dark - Diamond - F4\nScorpion - Diamond - F2' } });
    expect(form.queryByText(/skipping 2 already maxed \(Jade, Lizard; Raiden, Dark\)/)).not.toBeNull();
    act(() => form.getByRole('button', { name: 'Add 1' }).click());
    expect([saved().cards.map((c: { name: string }) => c.name), saved().maxed.length]).toEqual([['Scorpion'], 3]);
  });

  // Generated by /ship test coverage audit on 2026-10-18
  // Value: protects=Enter in Add card's Name box, which still calls add() while Add is greyed out, saves nothing for a card
  // on the Maxed record typed in as not owned, and keeps the typed name; fails_when=the onMaxedRecord check inside add()'s
  // update goes, so Enter lists a maxed card again as one to start; why_new=the test above only reads the greyed-out
  // button, never Enter; seam=SyncLoop.nextStamp spied; no_claim=the pack editor's Enter (PacksView.test.tsx)
  it('saves nothing on Enter for a card on the record typed in as not owned, keeping the name', () => {
    renderWith((s) => (s.maxed = [{ name: 'Raiden, Dark', rarityId: 'diamond' }]));
    const stamps = vi.spyOn(SyncLoop.prototype, 'nextStamp');
    const name = screen.getByPlaceholderText('e.g. Sub-Zero, Klassic (name, variant)') as HTMLInputElement;
    fireEvent.change(name, { target: { value: 'Dark Raiden' } });
    act(() => void fireEvent.keyDown(name, { key: 'Enter' }));
    expect([saved().cards, saved().maxed, stamps.mock.calls.length, name.value]).toEqual([[], [{ name: 'Raiden, Dark', rarityId: 'diamond' }], 0, 'Dark Raiden']);
  });

  // Generated by /ship review fixes on 2026-10-18
  // Value: protects=a Gold card on the record pasted back at its own cap with no Stage keeps its entry and day (found in
  // browser QA), and a Stage line still brings one back at the cap below with the entry off; fails_when=a re-pasted roster
  // drops non-ascending Gold cards from the record, or a Stage line no longer brings one back; why_new=the top-level test
  // uses Epic and Diamond only; seam=none; no_claim=the Stage parsing (cardList.test.ts)
  it('keeps a Gold card pasted back at its own cap with no Stage, and brings one back with a Stage line', () => {
    renderWith(
      (s) =>
        (s.maxed = [
          { name: 'Kenshi, Elder God', rarityId: 'gold', at: '2026-10-01' },
          { name: 'Baraka, Lizard', rarityId: 'gold' },
          { name: 'Sub-Zero, Klassic', rarityId: 'gold' },
        ]),
    );
    const form = within(screen.getByRole('heading', { name: 'Add card' }).closest('section')!);
    fireEvent.click(form.getByRole('button', { name: 'Paste a list…' }));
    fireEvent.change(document.querySelector('textarea')!, { target: { value: 'Kenshi, Elder God - Gold - F10\nBaraka, Lizard - Gold - Stage I\nSub-Zero, Klassic - Gold - Stage II' } });
    act(() => form.getByRole('button', { name: /^Add \d+$/ }).click());
    expect([saved().cards.map((c: { name: string; fusion: number; maxLevel?: number | null }) => [c.name, c.fusion, c.maxLevel ?? null]), saved().maxed]).toEqual([
      // F10 with Max A5, and A5 with Max A10 (the rarity's top, stored as none)
      [['Baraka, Lizard', 11, 16], ['Sub-Zero, Klassic', 16, null]],
      [{ name: 'Kenshi, Elder God', rarityId: 'gold', at: '2026-10-01' }],
    ]);
  });

  // Generated by /ship test coverage audit on 2026-10-18
  // Value: protects=a Stage line that puts a recorded Gold card at its top level (Stage I at A5, Stage II at A10) leaves
  // its record entry as it was, day and all; fails_when=the !atTopLevel guard on unmarkMaxed in addAll goes, so the entry
  // comes off and pruneDone puts it back dated today (a roster pasted with stages re-dates every maxed card);
  // why_new=the Gold test above brings Stage lines back below the cap only; seam=Date faked; no_claim=the Stage parsing
  // (cardList.test.ts)
  it('keeps the record entry, day and all, for a Stage line at its top level', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-10-18T09:00:00'));
    const record = [
      { name: 'Kenshi, Elder God', rarityId: 'gold', at: '2026-10-01' },
      { name: 'Baraka, Lizard', rarityId: 'gold' },
    ];
    renderWith((s) => (s.maxed = structuredClone(record)));
    const form = within(screen.getByRole('heading', { name: 'Add card' }).closest('section')!);
    fireEvent.click(form.getByRole('button', { name: 'Paste a list…' }));
    fireEvent.change(document.querySelector('textarea')!, { target: { value: 'Kenshi, Elder God - Gold - Stage I - A5\nBaraka, Lizard - Gold - Stage II - A10' } });
    act(() => form.getByRole('button', { name: 'Add 2' }).click());
    expect([saved().cards, saved().maxed]).toEqual([[], record]);
  });

  // Generated by /ship review fixes (cycle 3) on 2026-10-18
  // Value: protects=a card a paste just maxed is seen as on the record straight away (Add card greys out for it), even when
  // the record was empty; fails_when=the record's cached keys go stale after pruneDone adds to it in place; why_new=review
  // (state machines) reproduced it in a scratch test; seam=none; no_claim=a real sync
  // Extended by /ship review fixes on 2026-10-19: a listed card the paste raises to its top level is maxed that day, as a
  // level tap is (only a new card pasted at its top level goes on with no day); fails_when=the update loses its day.
  it('greys out Add card for a card a paste just maxed, starting from an empty record', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-10-18T09:00:00'));
    renderWith((s) => {
      s.maxed = [];
      s.cards = [{ id: 'a', name: 'Scorpion, Klassic', rarityId: 'diamond', fusion: 10, guest: false }];
    });
    const form = within(screen.getByRole('heading', { name: 'Add card' }).closest('section')!);
    fireEvent.click(form.getByRole('button', { name: 'Paste a list…' }));
    fireEvent.change(document.querySelector('textarea')!, { target: { value: 'Scorpion, Klassic - Diamond - F10\nRaiden, Dark - Diamond' } });
    act(() => form.getByRole('button', { name: 'Add 1, update 1' }).click());
    fireEvent.change(form.getByPlaceholderText('e.g. Sub-Zero, Klassic (name, variant)'), { target: { value: 'Scorpion, Klassic' } });
    expect([saved().maxed, (form.getByRole('button', { name: 'Add' }) as HTMLButtonElement).disabled]).toEqual([[{ name: 'Scorpion, Klassic', rarityId: 'diamond', at: '2026-10-18' }], true]);
  });

  // Generated by /ship review fixes on 2026-10-18
  // Value: protects=a Kameo on the record (owned already) is refused in Add card with a note to remove it from Maxed, not
  // one asking for a level the form doesn't have; fails_when=the Kameo is added as not owned, or the note asks for a
  // level; why_new=every refusal test used Diamond or Gold; seam=none; no_claim=the pack editor's note
  it('refuses a Kameo on the record and says to remove it from Maxed first', () => {
    renderWith((s) => (s.maxed = [{ name: 'Jade, Lizard', rarityId: 'kameo-gold' }]));
    const form = within(screen.getByRole('heading', { name: 'Add card' }).closest('section')!);
    fireEvent.change(form.getByLabelText('Rarity'), { target: { value: 'kameo-gold' } });
    fireEvent.change(form.getByPlaceholderText('e.g. Sub-Zero, Klassic (name, variant)'), { target: { value: 'Jade, Lizard' } });
    expect([(form.getByRole('button', { name: 'Add' }) as HTMLButtonElement).disabled, form.queryByLabelText('Current level'), form.queryByText(/Remove it from Maxed first/) != null]).toEqual([true, null, true]);
  });

  // Generated by /ship review fixes on 2026-10-18
  // Value: protects=a new Gold card pasted at its cap (with a Stage, or A10 without) and a new owned Kameo go on the
  // record with no day and leave the list; fails_when=a kind's top level is worked out wrong (Gold's Max from the Stage,
  // a Kameo's owned level), so the card is listed or recorded dated; why_new=the top-level paste tests use Epic and
  // Diamond only; seam=none; no_claim=the Stage parsing (cardList.test.ts)
  it('records a new Gold card pasted at its cap and a new owned Kameo, with no day', () => {
    renderWith((s) => (s.maxed = []));
    const form = within(screen.getByRole('heading', { name: 'Add card' }).closest('section')!);
    fireEvent.click(form.getByRole('button', { name: 'Paste a list…' }));
    fireEvent.change(document.querySelector('textarea')!, { target: { value: 'Goro, Tigrar Fury - Gold - Stage I - A5\nJax, Onslaught - Gold - A10\nJade, Lizard - Gold Kameo - F0' } });
    act(() => form.getByRole('button', { name: 'Add 3' }).click());
    expect([saved().cards, saved().maxed]).toEqual([
      [],
      [
        { name: 'Goro, Tigrar Fury', rarityId: 'gold' },
        { name: 'Jax, Onslaught', rarityId: 'gold' },
        { name: 'Jade, Lizard', rarityId: 'kameo-gold' },
      ],
    ]);
  });

  // Generated by /ship review fixes on 2026-10-18
  // Value: protects=a card pasted already at its top level keeps its record entry as it was (no day stays no day, a day
  // stays that day), and one not on the record goes on it with no day; fails_when=pasting a roster re-dates maxed cards
  // to today (found in browser QA); why_new=no test pasted a recorded card at its top level; seam=Date faked; no_claim=none
  it('keeps the record as it was for cards pasted at their top level, and adds new ones with no day', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-10-18T09:00:00'));
    renderWith((s) => (s.maxed = [{ name: 'Kori Blade', rarityId: 'epic' }, { name: 'Scorpion', rarityId: 'diamond', at: '2026-10-01' }]));
    const form = within(screen.getByRole('heading', { name: 'Add card' }).closest('section')!);
    fireEvent.click(form.getByRole('button', { name: 'Paste a list…' }));
    fireEvent.change(document.querySelector('textarea')!, { target: { value: 'Kori Blade - Epic - F10\nScorpion - Diamond - F10\nSonya Blade - Diamond - F10' } });
    act(() => form.getByRole('button', { name: /^Add \d+$/ }).click());
    expect([saved().cards, saved().maxed]).toEqual([
      [],
      [
        { name: 'Kori Blade', rarityId: 'epic' },
        { name: 'Scorpion', rarityId: 'diamond', at: '2026-10-01' },
        { name: 'Sonya Blade', rarityId: 'diamond' },
      ],
    ]);
  });

  // Generated by /ship test coverage audit on 2026-10-18
  // Value: protects=a tap that takes a card to its top level puts it on the record dated that day, with the maxed Undo;
  // fails_when=the store stops passing the date to pruneDone, or the day is built wrong (month off by one, no zero pad);
  // why_new=engine.test.ts passes the date itself, with a two-digit month and day; seam=Date faked; no_claim=time zones
  it('records a card a level tap maxes, dated that day', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-03-05T09:00:00'));
    renderWith((s) => (s.cards = [{ id: 'scorpion', name: 'Scorpion', rarityId: 'diamond', fusion: 10, guest: false }]));
    act(() => screen.getByRole('button', { name: 'Raise level' }).click());
    expect([saved().cards, saved().maxed]).toEqual([[], [{ name: 'Scorpion', rarityId: 'diamond', at: '2026-03-05' }]]);
    expect(lastUndo?.label).toMatch(/Scorpion is maxed and removed$/);
    // Undo puts the card back at F9 and takes it off the record again.
    act(() => undo());
    expect([saved().cards.map((c: { fusion: number }) => c.fusion), saved().maxed]).toEqual([[10], []]);
  });

  // Generated by /ship review fixes on 2026-10-18
  // Value: protects=gear done at its kard threshold (F3) is called done, not maxed, in the Undo, and isn't recorded;
  // fails_when=the Undo says maxed for a piece the Maxed page doesn't list; why_new=review (Red Team); seam=none;
  // no_claim=which cards pruneDone records (engine.test.ts)
  it('says gear done at F3 is done, not maxed, and leaves it off the record', () => {
    renderWith((s) => (s.cards = [{ id: 'hooks', name: 'Hook Swords', rarityId: 'epic', fusion: 3, guest: false }]));
    act(() => screen.getByRole('button', { name: 'Raise level' }).click());
    expect([saved().cards, saved().maxed, lastUndo?.label]).toEqual([[], [], 'Hook Swords is done and removed']);
  });
});

describe('Cards: No kards', () => {
  let update!: ReturnType<typeof useStore>['update'];
  let lastUndo: ReturnType<typeof useStore>['lastUndo'] = null;
  function renderWith(cards: ReturnType<typeof defaultState>['cards'], kards = 0) {
    const s = defaultState();
    s.cards = cards;
    s.rarities.find((r) => r.id === 'diamond')!.fusionUpKards = kards;
    localStorage.setItem('mkmax:v1', JSON.stringify(s));
    render(
      <StoreProvider>
        <PlanProvider>
          <Grab onRender={(store) => ((update = store.update), (lastUndo = store.lastUndo))} />
          <CardsView sub="cards" onSub={() => {}} />
        </PlanProvider>
      </StoreProvider>,
    );
    return vi.spyOn(SyncLoop.prototype, 'nextStamp');
  }
  const saved = () => JSON.parse(localStorage.getItem('mkmax:v1')!);
  const box = () => screen.getByLabelText('No kards') as HTMLInputElement;
  /** The card's own block in the list: the nearest one holding its Delete button. */
  const rowOf = (name: string) => {
    let el: HTMLElement | null = screen.getByText(name);
    while (el && !within(el).queryByRole('button', { name: 'Delete' })) el = el.parentElement;
    return within(el!);
  };

  // Value: protects=the No kards box shows only where kards apply; fails_when=it shows on Realm Klash gear (which never
  // takes kards) or a Kameo, or is missing on a character or gear; why_new=No kards is new; seam=none
  it('offers No kards on characters and gear, not on Realm Klash gear or Kameos', () => {
    renderWith([
      { id: 'scorpion', name: 'Scorpion', rarityId: 'diamond', fusion: 2, guest: false },
      { id: 'kunai', name: 'Kombat Kunai', rarityId: 'epic', fusion: 2, guest: false },
      { id: 'sash', name: 'Shadow Sash', rarityId: 'epic', fusion: 2, guest: false },
      { id: 'jade', name: 'Jade', rarityId: 'kameo-gold', fusion: 0, guest: false },
    ]);
    expect(['Scorpion', 'Kombat Kunai', 'Shadow Sash', 'Jade'].map((n) => rowOf(n).queryByLabelText('No kards') != null)).toEqual([true, true, false, false]);
  });

  // Value: protects=a card left marked No kards where the box wouldn't normally show (a rarity without kards) can still be
  // unticked; fails_when=the box shows only on rarities with a kard threshold, so the flag can't be cleared; why_new=
  // review (testing); seam=none
  it('still offers No kards to untick on a rarity without kards', () => {
    renderWith([{ id: 'u', name: 'Kombat Gloves', rarityId: 'uncommon', fusion: 2, guest: false, noKards: true }]);
    expect(box().checked).toBe(true);
    fireEvent.click(box());
    expect(saved().cards[0].noKards).toBeUndefined();
  });

  // Value: protects=a No kards tap a sync already made saves nothing; fails_when=the recipe's already-that-way check goes, so
  // the tap stamps a save (and works the goal out again); why_new=review (testing): only a deleted card was covered;
  // seam=the box's handler as the screen had it before the sync, a grabbed update stands in for the sync,
  // SyncLoop.nextStamp spied; no_claim=a real sync
  it('saves nothing for an untick a sync already made', () => {
    const stamps = renderWith([{ id: 'noob', name: 'Noob Saibot MK1', rarityId: 'diamond', fusion: 1, guest: false, noKards: true }]);
    const el = box();
    const onChange = (el as unknown as Record<string, { onChange: (e: unknown) => void }>)[Object.keys(el).find((k) => k.startsWith('__reactProps$'))!].onChange;
    stamps.mockClear();
    act(() => update((d) => void delete d.cards[0].noKards));
    act(() => onChange({ target: { checked: false } }));
    expect(stamps).toHaveBeenCalledTimes(1); // the sync stand-in only
  });

  // Value: protects=ticking No kards saves it with an Undo and takes away the card's Use N kards button and "to F3" chip;
  // fails_when=the button stays (kards spent on a card the game won't take them on) or nothing is saved; why_new=No kards
  // is new; seam=none; no_claim=the planner's values (engine.test.ts)
  it('saves No kards with an Undo and stops offering kards on the card', () => {
    renderWith([{ id: 'noob', name: 'Noob Saibot MK1', rarityId: 'diamond', fusion: 4, guest: false }], 1);
    expect(screen.queryByRole('button', { name: 'Use 1 kard' })).not.toBeNull();
    fireEvent.click(box());
    expect([saved().cards[0].noKards, lastUndo?.label, screen.queryByRole('button', { name: 'Use 1 kard' })]).toEqual([true, 'Noob Saibot MK1: no Fusion Up Kards', null]);
  });

  // Value: protects=a No kards piece shows its Max goal, and unticking keeps one past F3 on Max; fails_when=unticking puts
  // it back on the rarity's F3 goal and it's removed as done at once; why_new=No kards is new; seam=none
  it('keeps a piece past F3 on Max when No kards is unticked', () => {
    renderWith([{ id: 'kunai', name: 'Kombat Kunai', rarityId: 'epic', fusion: 6, guest: false, noKards: true }]);
    expect(screen.queryByText('Goal: Max (F10), no kards')).not.toBeNull();
    fireEvent.click(box());
    expect(saved().cards.map((c: { id: string; goal?: string; noKards?: boolean }) => [c.id, c.goal, c.noKards])).toEqual([['kunai', 'max', undefined]]);
    expect(lastUndo?.label).toBe('Kombat Kunai: Fusion Up Kards allowed');
  });

  // Value: protects=unticking No kards on a piece below F3 leaves its goal alone, so it's tracked to F3 again; fails_when=
  // unticking always saves Goal Max, so packs are bought for copies kards would give; why_new=only a piece past F3 was
  // unticked; seam=none; no_claim=a piece with a Goal of its own
  it('puts a piece below F3 back on its F3 goal when No kards is unticked', () => {
    renderWith([{ id: 'kori', name: 'Kori Blade', rarityId: 'epic', fusion: 2, guest: false, noKards: true }]);
    fireEvent.click(box());
    expect(saved().cards.map((c: { id: string; goal?: string; noKards?: boolean }) => [c.id, c.goal, c.noKards])).toEqual([['kori', undefined, undefined]]);
    expect([screen.queryByText('2 to F3') != null, lastUndo?.label]).toEqual([true, 'Kori Blade: Fusion Up Kards allowed']);
  });

  // Value: protects=a No kards tap on a card a sync deleted saves nothing; fails_when=the recipe stamps the save anyway;
  // why_new=No kards is new; seam=the box's handler as the screen had it before the sync, a grabbed update stands in for
  // the sync, SyncLoop.nextStamp spied; no_claim=a real sync
  it('saves nothing for No kards on a card a sync deleted', () => {
    const stamps = renderWith([{ id: 'noob', name: 'Noob Saibot MK1', rarityId: 'diamond', fusion: 1, guest: false }]);
    const el = box();
    const onChange = (el as unknown as Record<string, { onChange: (e: unknown) => void }>)[Object.keys(el).find((k) => k.startsWith('__reactProps$'))!].onChange;
    stamps.mockClear();
    act(() => update((d) => void (d.cards = [])));
    act(() => onChange({ target: { checked: true } }));
    expect(stamps).toHaveBeenCalledTimes(1); // the sync stand-in only
  });
});

describe('Tower gear: the kard threshold filter', () => {
  // A piece's copies line as a whole: under the filter each count is its own span, so it isn't one text node.
  const copiesLine = (text: string) => screen.queryByText((_, el) => el?.tagName === 'SPAN' && el.classList.contains('text-muted') && el.textContent?.trim() === text);

  // Generated on 2026-10-22 (Tower gear filter)
  // Value: protects=Below kard threshold lists only tower gear that still needs copies before Fusion Up Kards work, with
  // counts on both options and per tower, and a piece raised to the threshold stays listed until the filter changes;
  // fails_when=the filter reads the level instead of copiesToThreshold (so No kards gear, Realm Klash gear or a rarity
  // with no kards slips in), a raised piece vanishes mid-tap, or the counts go stale; why_new=Tower gear had no filter; seam=none;
  // no_claim=how the plan values those copies (engine tests)
  // Extended on 2026-10-22 (/ship review): under the filter a piece tracked past F3 leads with its copies to F3;
  // fails_when=the line shows only copies to the goal, or the F3 part shows with the filter off.
  // Extended on 2026-10-22 (/ship test coverage audit): Value: protects=with the filter off a piece's line is only its copies
  // to its goal; fails_when=the filter check is dropped from the copies-to-F3 lead; why_new=the old text match still found the
  // goal's count inside the lead, so it passed with the lead shown; seam=none; no_claim=the wrap on phones (jsdom has no layout)
  it('lists only gear below the kard threshold, and keeps a piece raised to it until the filter changes', () => {
    const s = defaultState();
    // Epic tracked to Max, so a piece raised to F3 stays on the list (tracked to F3 it would be done and removed there).
    s.rarities.find((r) => r.id === 'epic')!.goal = 'max';
    const tower = (id: string, name: string, rarityId: string, fusion: number, extra: object = {}) => ({ id, name, rarityId, fusion, guest: false, source: 'tower' as const, sourceNote: 'Lin Kuei Tower', ...extra });
    s.cards = [
      tower('kori', 'Kori Blade', 'epic', 3), // F2
      tower('fan', 'Kitana Fan', 'epic', 4), // at F3: kards can finish it
      tower('gloves', 'Kombat Gloves', 'uncommon', 1), // Uncommon has no kards, so no threshold
      tower('mask', 'Noob Mask', 'epic', 1, { noKards: true }), // No kards: the threshold means nothing to it
      tower('sash', 'Shadow Sash', 'epic', 1), // Realm Klash gear never takes kards, even tagged as tower gear
    ];
    localStorage.setItem('mkmax:v1', JSON.stringify(s));
    render(
      <StoreProvider>
        <PlanProvider>
          <CardsView sub="towers" onSub={() => {}} />
        </PlanProvider>
      </StoreProvider>,
    );
    const filter = screen.getByLabelText('Filter tower gear') as HTMLSelectElement;
    const options = () => [...filter.options].map((o) => o.textContent);
    // Names on the tower's card only: the Cards page stays in the document, hidden, and lists the same cards.
    const names = () => {
      const section = screen.queryByRole('heading', { name: /^Lin Kuei Tower/ })?.closest('section');
      return section ? [...new Set(within(section as HTMLElement).queryAllByText(/^(Kori Blade|Kitana Fan|Kombat Gloves|Noob Mask|Shadow Sash)$/).map((n) => n.textContent))] : [];
    };
    // The whole line, so a copies-to-F3 lead shown with the filter off fails it (the goal's count alone would still match).
    expect([options(), names().length, copiesLine('8 copies to F10') != null]).toEqual([['All tower gear (5)', 'Below kard threshold (1)', 'Not owned (0)'], 5, true]);

    // Under the filter, Kori Blade (tracked to F10) leads with its copies to the kard threshold.
    fireEvent.change(filter, { target: { value: 'belowThreshold' } });
    // The intro still counts every piece of tower gear, not just the ones the filter lists.
    expect([
      names(),
      screen.queryByText('1 below threshold') != null,
      copiesLine('1 copy to F3 · 8 copies to F10') != null,
      screen.queryByText(/5 items left in total\./) != null,
    ]).toEqual([['Kori Blade'], true, true, true]);

    // F2 → F3: it reaches the threshold but stays listed, so it can be tapped back; the counts say what's still below.
    act(() => screen.getByRole('button', { name: 'Raise level' }).click());
    const saved = JSON.parse(localStorage.getItem('mkmax:v1')!).cards as { id: string; fusion: number }[];
    expect([saved.find((c) => c.id === 'kori')?.fusion, names(), options()[1], screen.queryByText('0 below threshold') != null]).toEqual([4, ['Kori Blade'], 'Below kard threshold (0)', true]);
    // Extended on 2026-10-25 (/ship coverage audit, Tower dropdown)
    // Value: protects=a piece kept listed after a tap isn't counted on any option it no longer fits, so Not owned doesn't
    // count gear you own; fails_when=the counts include pieces kept listed after a tap; why_new=the Not owned test taps a
    // piece still below the threshold, so both counts agree anyway; seam=none; no_claim=none beyond protects
    expect(options()[2]).toBe('Not owned (0)');
    // Extended on 2026-10-25 (/ship review, run 15 pass 2, design)
    // Value: protects=a piece kept listed after a tap says why (it no longer fits the filter), and loses that note when
    // tapped back; fails_when=a kept piece looks like the others, so the heading's count and the rows shown disagree with
    // nothing saying why; why_new=review (Codex design); seam=none; no_claim=how dimmed it looks
    expect(screen.queryByText('At the kard threshold now')).not.toBeNull();
    // Tapped back to F2, it's still listed and counted again, once.
    act(() => screen.getByRole('button', { name: 'Lower level' }).click());
    expect(screen.queryByText('At the kard threshold now')).toBeNull();
    const back = JSON.parse(localStorage.getItem('mkmax:v1')!).cards as { id: string; fusion: number }[];
    expect([back.find((c) => c.id === 'kori')?.fusion, names(), options()[1], screen.queryByText('1 below threshold') != null]).toEqual([3, ['Kori Blade'], 'Below kard threshold (1)', true]);
    act(() => screen.getByRole('button', { name: 'Raise level' }).click());
    // Extended on 2026-10-25 (/ship review, run 15 pass 3, Red Team)
    // Value: protects=the kept piece's note says why it no longer fits as it is now: raised past F3 it says past, not at;
    // fails_when=the note says At the kard threshold now for any piece that no longer fits; why_new=review (Red Team);
    // seam=none; no_claim=none beyond protects
    act(() => screen.getByRole('button', { name: 'Raise level' }).click());
    expect([screen.queryByText('Past the kard threshold now') != null, screen.queryByText('At the kard threshold now')]).toEqual([true, null]);
    // A fresh pick of the filter drops it: at F3 or past it, kards can finish it.
    fireEvent.change(filter, { target: { value: 'all' } });
    fireEvent.change(filter, { target: { value: 'belowThreshold' } });
    expect([names(), options()[1], screen.queryByText('None of your tower gear is below the kard threshold.') != null]).toEqual([[], 'Below kard threshold (0)', true]);
  });

  // Generated on 2026-10-25 (/ship review, state machines, Tower gear filter)
  // Value: protects=under Not owned, a tap on a piece a sync has already raised to F0 saves nothing and doesn't keep it
  // listed, so the filter and its count drop it; fails_when=the stale tap is kept listed, or saves a level on top of the
  // sync's; why_new=review (state machines): only Below kard threshold had this case; seam=a sync made with the store's
  // update in the same act as the tap; no_claim=none beyond protects
  it("doesn't keep a Not owned piece listed for a tap a sync got to first", () => {
    const s = defaultState();
    s.cards = [{ id: 'kori', name: 'Kori Blade', rarityId: 'epic', fusion: 0, guest: false, source: 'tower', sourceNote: 'Lin Kuei Tower' }];
    localStorage.setItem('mkmax:v1', JSON.stringify(s));
    let update!: ReturnType<typeof useStore>['update'];
    render(
      <StoreProvider>
        <PlanProvider>
          <Grab onRender={(store) => (update = store.update)} />
          <CardsView sub="towers" onSub={() => {}} />
        </PlanProvider>
      </StoreProvider>,
    );
    const filter = screen.getByLabelText('Filter tower gear') as HTMLSelectElement;
    fireEvent.change(filter, { target: { value: 'unowned' } });
    const raise = screen.getByRole('button', { name: 'Raise level' });
    act(() => {
      update((d) => void (d.cards[0].fusion = 1));
      raise.click();
    });
    const saved = JSON.parse(localStorage.getItem('mkmax:v1')!).cards as { fusion: number }[];
    expect([saved[0].fusion, screen.queryByRole('heading', { name: /^Lin Kuei Tower/ }), filter.options[2].textContent]).toEqual([1, null, 'Not owned (0)']);
  });

  // Generated on 2026-10-25 (Tower gear filter: Not owned)
  // Value: protects=Not owned lists only tower gear at no level yet, counted on its option and per tower, keeps a piece
  // raised to F0 listed until the filter is picked again, and says so when every piece is owned; fails_when=the filter
  // reads something other than the level, a raised piece vanishes mid-tap, the counts go stale, or the empty message
  // talks about the kard threshold; why_new=new filter option; seam=none; no_claim=none beyond protects
  it('lists only tower gear not owned yet, and keeps a piece raised to F0 until the filter changes', () => {
    const s = defaultState();
    const tower = (id: string, name: string, rarityId: string, fusion: number, sourceNote: string) => ({ id, name, rarityId, fusion, guest: false, source: 'tower' as const, sourceNote });
    s.cards = [tower('kori', 'Kori Blade', 'epic', 0, 'Lin Kuei Tower'), tower('fan', 'Kitana Fan', 'epic', 2, 'Lin Kuei Tower'), tower('mask', 'Noob Mask', 'rare', 0, 'Shirai Ryu Tower')];
    // Extended on 2026-10-25 (/ship coverage audit, Tower dropdown): Kori Blade tracked past F3, for the copies line below.
    s.cards[0].goal = 'max';
    localStorage.setItem('mkmax:v1', JSON.stringify(s));
    render(
      <StoreProvider>
        <PlanProvider>
          <CardsView sub="towers" onSub={() => {}} />
        </PlanProvider>
      </StoreProvider>,
    );
    const filter = screen.getByLabelText('Filter tower gear') as HTMLSelectElement;
    const options = () => [...filter.options].map((o) => o.textContent);
    const section = (tower: string) => screen.queryByRole('heading', { name: new RegExp(`^${tower}`) })?.closest('section') as HTMLElement | null;
    const names = () => ['Lin Kuei Tower', 'Shirai Ryu Tower'].flatMap((t) => (section(t) ? [...new Set(within(section(t)!).queryAllByText(/^(Kori Blade|Kitana Fan|Noob Mask)$/).map((n) => n.textContent))] : []));
    expect(options()).toEqual(['All tower gear (3)', 'Below kard threshold (3)', 'Not owned (2)']);

    fireEvent.change(filter, { target: { value: 'unowned' } });
    expect([names(), screen.getAllByText('1 not owned').length]).toEqual([['Kori Blade', 'Noob Mask'], 2]);
    // Extended on 2026-10-25 (/ship coverage audit, Tower dropdown)
    // Value: protects=under Not owned, gear tracked past F3 shows only its copies to its goal, with no copies-to-F3 lead,
    // which belongs to Below kard threshold; fails_when=the lead is shown under any filter but All (filter !== 'all'),
    // so Not owned reads as a threshold view; why_new=the lead was only checked with the filter off and on Below kard
    // threshold; seam=none; no_claim=how the line wraps on a phone
    expect([copiesLine('11 copies to F10') != null, copiesLine('4 copies to F3 · 11 copies to F10')]).toEqual([true, null]);

    // F0 is owned: the piece stays listed so the tap can be taken back, but the counts no longer count it.
    act(() => within(section('Lin Kuei Tower')!).getByRole('button', { name: 'Raise level' }).click());
    const saved = () => JSON.parse(localStorage.getItem('mkmax:v1')!).cards as { id: string; fusion: number }[];
    expect([saved().find((c) => c.id === 'kori')?.fusion, names(), options()[2], section('Lin Kuei Tower')!.querySelector('h2')!.textContent]).toEqual([1, ['Kori Blade', 'Noob Mask'], 'Not owned (1)', 'Lin Kuei Tower 0 not owned']);
    // Extended on 2026-10-25 (/ship review, run 15 pass 2, design)
    // Value: protects=a piece kept listed after a tap says why (it no longer fits the filter), under Not owned too; fails_when=a kept piece looks like the others, so the heading's count and the rows shown disagree with
    // nothing saying why; why_new=review (Codex design); seam=none; no_claim=how dimmed it looks
    expect([within(section('Lin Kuei Tower')!).queryByText('Owned now') != null, within(section('Shirai Ryu Tower')!).queryByText('Owned now')]).toEqual([true, null]);
    // Extended on 2026-10-25 (/ship review, run 15 pass 3, state machines)
    // Value: protects=a piece raised to F0 and lowered back is listed and counted as not owned again, without the note;
    // fails_when=tapping back leaves it uncounted or still labelled Owned now; why_new=review (state machines): only the
    // Below kard threshold filter checked a tap back; seam=none; no_claim=none beyond protects
    act(() => within(section('Lin Kuei Tower')!).getByRole('button', { name: 'Lower level' }).click());
    expect([saved().find((c) => c.id === 'kori')?.fusion, options()[2], section('Lin Kuei Tower')!.querySelector('h2')!.textContent, screen.queryByText('Owned now')]).toEqual([0, 'Not owned (2)', 'Lin Kuei Tower 1 not owned', null]);
    act(() => within(section('Lin Kuei Tower')!).getByRole('button', { name: 'Raise level' }).click());

    fireEvent.change(filter, { target: { value: 'all' } });
    fireEvent.change(filter, { target: { value: 'unowned' } });
    expect([names(), options()[2]]).toEqual([['Noob Mask'], 'Not owned (1)']);

    act(() => within(section('Shirai Ryu Tower')!).getByRole('button', { name: 'Raise level' }).click());
    fireEvent.change(filter, { target: { value: 'all' } });
    fireEvent.change(filter, { target: { value: 'unowned' } });
    expect([names(), options()[2], screen.queryByText('You own every piece of your tower gear.') != null]).toEqual([[], 'Not owned (0)', true]);
  });

  // Generated on 2026-10-22 (/ship test coverage audit, Tower gear filter)
  // Value: protects=with Below kard threshold on, a tower with no gear below the threshold isn't listed at all, and towers
  // sort by the pieces they list; fails_when=the filter is applied inside each tower after grouping, leaving an empty
  // "0 below threshold" tower, or the order still counts every piece; why_new=the first test has one tower only;
  // seam=none; no_claim=the columns layout on wide screens (jsdom has no layout)
  it('drops a tower with nothing below the threshold, and orders towers by what they list', () => {
    const s = defaultState();
    s.rarities.find((r) => r.id === 'epic')!.goal = 'max';
    const tower = (id: string, name: string, fusion: number, sourceNote: string) => ({ id, name, rarityId: 'epic', fusion, guest: false, source: 'tower' as const, sourceNote });
    s.cards = [
      // Shirai Ryu has the most gear, but all of it is past F3.
      tower('a', 'Ryu Kunai', 4, 'Shirai Ryu Tower'),
      tower('b', 'Ryu Mask', 5, 'Shirai Ryu Tower'),
      tower('c', 'Ryu Chain', 6, 'Shirai Ryu Tower'),
      tower('d', 'Ryu Sword', 7, 'Shirai Ryu Tower'),
      // Lin Kuei has more gear than Thunder, but less of it below the threshold.
      tower('e', 'Kori Blade', 3, 'Lin Kuei Tower'),
      tower('f', 'Kori Gloves', 4, 'Lin Kuei Tower'),
      tower('g', 'Kori Mask', 5, 'Lin Kuei Tower'),
      tower('h', 'Wrath Hammer', 1, 'Thunder Tower'),
      tower('i', 'Thunder Staff', 2, 'Thunder Tower'),
    ];
    localStorage.setItem('mkmax:v1', JSON.stringify(s));
    render(
      <StoreProvider>
        <PlanProvider>
          <CardsView sub="towers" onSub={() => {}} />
        </PlanProvider>
      </StoreProvider>,
    );
    // Tower headings only: the Cards page stays in the document, hidden, with headings of its own.
    const headings = () => screen.queryAllByRole('heading', { level: 2 }).map((h) => h.textContent).filter((t) => /Tower/.test(t ?? ''));
    expect(headings()).toEqual(['Shirai Ryu Tower 4 left', 'Lin Kuei Tower 3 left', 'Thunder Tower 2 left']);

    fireEvent.change(screen.getByLabelText('Filter tower gear'), { target: { value: 'belowThreshold' } });
    expect(headings()).toEqual(['Thunder Tower 2 below threshold', 'Lin Kuei Tower 1 below threshold']);
    // More than one copy to F3 reads in the plural (Wrath Hammer at F0, tracked to F10).
    expect(copiesLine('3 copies to F3 · 10 copies to F10')).not.toBeNull();
  });

  // Generated on 2026-10-22 (/ship adversarial review, Tower gear filter)
  // Value: protects=under the filter, a level tap a sync got to first saves nothing and doesn't keep its piece listed;
  // fails_when=the piece is pinned before the store checks the tap, so gear a sync took to F3 stays listed and counted;
  // why_new=the stale-tap test above runs with the filter off; seam=a grabbed update stands in for the sync;
  // no_claim=a real sync
  it("doesn't keep a piece listed for a tap a sync got to first", () => {
    let update!: ReturnType<typeof useStore>['update'];
    const s = defaultState();
    s.rarities.find((r) => r.id === 'epic')!.goal = 'max';
    s.cards = [{ id: 'kori', name: 'Kori Blade', rarityId: 'epic', fusion: 3, guest: false, source: 'tower', sourceNote: 'Lin Kuei Tower' }];
    localStorage.setItem('mkmax:v1', JSON.stringify(s));
    render(
      <StoreProvider>
        <PlanProvider>
          <Grab onRender={(store) => (update = store.update)} />
          <CardsView sub="towers" onSub={() => {}} />
        </PlanProvider>
      </StoreProvider>,
    );
    const filter = screen.getByLabelText('Filter tower gear') as HTMLSelectElement;
    fireEvent.change(filter, { target: { value: 'belowThreshold' } });
    // The tap as the screen had it at F2, landing after a sync took Kori Blade to F3.
    const raise = screen.getByRole('button', { name: 'Raise level' });
    act(() => {
      update((d) => void (d.cards[0].fusion = 4));
      raise.click();
    });
    const saved = JSON.parse(localStorage.getItem('mkmax:v1')!).cards as { id: string; fusion: number }[];
    expect([saved[0].fusion, screen.queryByRole('heading', { name: /^Lin Kuei Tower/ }), filter.options[1].textContent]).toEqual([4, null, 'Below kard threshold (0)']);
  });

  // Generated on 2026-10-25 (/ship review, run 15 pass 3, Red Team)
  // Value: protects=a tapped piece a sync marks No kards (so it has no threshold) stays listed and says it has no kard
  // threshold now, not that it reached it; fails_when=the note claims the threshold for any piece that stops fitting;
  // why_new=review (Red Team); seam=a grabbed update stands in for the sync; no_claim=a real sync
  it('says a kept piece has no kard threshold once a sync marks it No kards', () => {
    let update!: ReturnType<typeof useStore>['update'];
    const s = defaultState();
    s.rarities.find((r) => r.id === 'epic')!.goal = 'max';
    s.cards = [{ id: 'kori', name: 'Kori Blade', rarityId: 'epic', fusion: 2, guest: false, source: 'tower', sourceNote: 'Lin Kuei Tower' }];
    localStorage.setItem('mkmax:v1', JSON.stringify(s));
    render(
      <StoreProvider>
        <PlanProvider>
          <Grab onRender={(store) => (update = store.update)} />
          <CardsView sub="towers" onSub={() => {}} />
        </PlanProvider>
      </StoreProvider>,
    );
    fireEvent.change(screen.getByLabelText('Filter tower gear'), { target: { value: 'belowThreshold' } });
    // F1 to F2: still below the threshold, so no note yet.
    act(() => screen.getByRole('button', { name: 'Raise level' }).click());
    expect(screen.queryByText(/kard threshold now$/)).toBeNull();
    act(() => update((d) => void (d.cards[0].noKards = true)));
    expect([screen.queryByRole('heading', { name: /^Lin Kuei Tower/ }) != null, screen.queryByText('No kard threshold now') != null]).toEqual([true, true]);
    // Extended on 2026-10-25 (/ship review, run 16, Red Team)
    // Value: protects=a piece kept at the threshold (F3) that is then marked No kards says it has no threshold, as the
    // guide says, not that it's at it; fails_when=the level is checked before No kards; why_new=the test above marks it
    // below the threshold only; seam=a grabbed update stands in for the sync; no_claim=a real sync
    act(() => update((d) => void (d.cards[0].noKards = false)));
    act(() => screen.getByRole('button', { name: 'Raise level' }).click());
    expect(screen.queryByText('At the kard threshold now')).not.toBeNull();
    act(() => update((d) => void (d.cards[0].noKards = true)));
    expect([screen.queryByText('At the kard threshold now'), screen.queryByText('No kard threshold now') != null]).toEqual([null, true]);
  });

  // Generated on 2026-10-22 (/ship review, Tower gear filter)
  // Value: protects=with the filter on, gear tracked only to F3 that's raised to F3 is done and leaves the list with an
  // Undo that brings it back; fails_when=the filter keeps a done piece on screen, or the step loses its done Undo;
  // why_new=the other filter tests track Epic to Max; seam=none; no_claim=done handling on Cards (store tests)
  // Extended on 2026-10-22 (/ship test coverage audit, Tower gear filter)
  // Value: protects=with no tower gear left, only "No tower gear left." shows: no filter and no "none below the
  // threshold" line beside it; fails_when=the total > 0 guard is dropped from the filter or the empty-filter message;
  // why_new=no test rendered Tower gear with no gear left; seam=none; no_claim=none beyond protects
  // Extended on 2026-10-22 (/ship review): gear whose goal is F3 shows its copies to F3 once under the filter;
  // fails_when=the copies-to-F3 lead is added in front of a goal that is F3 itself.
  it('leaves gear tracked to F3 that reaches F3 under the filter, with an Undo', () => {
    let lastUndo = null as ReturnType<typeof useStore>['lastUndo'];
    let undo!: ReturnType<typeof useStore>['undo'];
    const s = defaultState(); // Epic gear keeps its default goal, F3
    s.cards = [{ id: 'kori', name: 'Kori Blade', rarityId: 'epic', fusion: 3, guest: false, source: 'tower', sourceNote: 'Lin Kuei Tower' }];
    localStorage.setItem('mkmax:v1', JSON.stringify(s));
    render(
      <StoreProvider>
        <PlanProvider>
          <Grab onRender={(store) => ((lastUndo = store.lastUndo), (undo = store.undo))} />
          <CardsView sub="towers" onSub={() => {}} />
        </PlanProvider>
      </StoreProvider>,
    );
    fireEvent.change(screen.getByLabelText('Filter tower gear'), { target: { value: 'belowThreshold' } });
    // Its goal is F3, so its copies to F3 show once, not twice.
    expect(copiesLine('1 copy to F3')).not.toBeNull();
    act(() => screen.getByRole('button', { name: 'Raise level' }).click());
    const saved = () => JSON.parse(localStorage.getItem('mkmax:v1')!).cards as { id: string }[];
    expect([screen.queryByRole('heading', { name: /^Lin Kuei Tower/ }), saved().some((c) => c.id === 'kori'), lastUndo?.label]).toEqual([null, false, expect.stringMatching(/done/)]);
    // That was the only tower gear, so the page says so and nothing else: a filter over nothing would only confuse.
    expect([screen.queryByLabelText('Filter tower gear'), screen.queryByText(/^No tower gear left\./) != null, screen.queryByText('None of your tower gear is below the kard threshold.')]).toEqual([null, true, null]);

    act(() => undo());
    expect([screen.queryByRole('heading', { name: /^Lin Kuei Tower/ })?.textContent, saved().some((c) => c.id === 'kori')]).toEqual(['Lin Kuei Tower 1 below threshold', true]);
  });
});

describe('Cards: picking a tower', () => {
  function renderTowers() {
    const s = defaultState();
    const tower = (id: string, name: string, sourceNote: string) => ({ id, name, rarityId: 'epic', fusion: 1, guest: false, source: 'tower' as const, sourceNote });
    // Shirai Ryu named twice, with different capitals: one tower, spelled as the first card has it.
    s.cards = [tower('kunai', 'Ryu Kunai', 'Shirai Ryu Tower'), tower('mask', 'Ryu Mask', 'shirai ryu tower'), tower('kori', 'Kori Blade', 'Lin Kuei Tower')];
    localStorage.setItem('mkmax:v1', JSON.stringify(s));
    render(
      <StoreProvider>
        <PlanProvider>
          <CardsView sub="cards" onSub={() => {}} />
        </PlanProvider>
      </StoreProvider>,
    );
  }
  const saved = () => JSON.parse(localStorage.getItem('mkmax:v1')!).cards as { name: string; sourceNote?: string }[];
  const towerOf = (name: string) => saved().find((c) => c.name === name)?.sourceNote;
  const options = (select: HTMLElement) => [...(select as HTMLSelectElement).options].map((o) => o.textContent);
  // Add a tower or fix its spelling… picked by its label, not the hidden value behind it.
  const pickNewTower = (select: HTMLElement) =>
    fireEvent.change(select, { target: { value: [...(select as HTMLSelectElement).options].find((o) => o.textContent === 'Add a tower or fix its spelling…')!.value } });

  // Generated on 2026-10-22 (Tower dropdown)
  // Value: protects=Add card offers the towers your gear already names, A to Z and once each whatever the capitals, saves
  // the one picked, and takes a new name through Add a tower or fix its spelling…; fails_when=the list repeats a tower in other capitals,
  // the pick isn't saved, or a new tower can't be added; why_new=the Tower box was a text box; seam=none;
  // no_claim=the paste list, which still takes the tower from the line
  it('picks a tower for a new card from the ones already named, or adds a new one', () => {
    renderTowers();
    const form = within(screen.getByRole('heading', { name: 'Add card' }).closest('section')!);
    const name = form.getByPlaceholderText('e.g. Sub-Zero, Klassic (name, variant)');
    fireEvent.change(form.getByLabelText('Rarity'), { target: { value: 'epic' } });
    fireEvent.change(form.getByLabelText('Source'), { target: { value: 'tower' } });
    expect(options(form.getByLabelText('Tower'))).toEqual(['Choose a tower…', 'Lin Kuei Tower', 'Shirai Ryu Tower', 'Add a tower or fix its spelling…']);

    fireEvent.change(name, { target: { value: 'Ryu Chain' } });
    fireEvent.change(form.getByLabelText('Tower'), { target: { value: 'Shirai Ryu Tower' } });
    fireEvent.click(form.getByRole('button', { name: 'Add' }));

    fireEvent.change(name, { target: { value: 'Wrath Hammer' } });
    pickNewTower(form.getByLabelText('Tower'));
    fireEvent.change(form.getByPlaceholderText('Tower name'), { target: { value: 'Thunder Tower' } });
    fireEvent.click(form.getByRole('button', { name: 'Add' }));
    expect([towerOf('Ryu Chain'), towerOf('Wrath Hammer')]).toEqual(['Shirai Ryu Tower', 'Thunder Tower']);
  });

  // Generated on 2026-10-22 (Tower dropdown)
  // Value: protects=a card's Tower box switches it to another named tower, a new tower typed after Add a tower or fix its spelling… is saved
  // and then listed, and leaving that box empty keeps the tower it had; fails_when=picking Add a tower or fix its spelling… clears the
  // card's tower, or a new name never joins the list; why_new=the Tower box was a text box; seam=none; no_claim=none
  // Extended on 2026-10-22 (/ship test coverage audit): a card spelled in other capitals shows the list's tower, a name
  // typed and then erased keeps the tower, Enter finishes a new name, and No tower clears it; fails_when=the spelling
  // match goes, erasing clears the tower, Enter does nothing, or No tower stops saving
  it("changes a card's tower from the list, and keeps it when Add a tower or fix its spelling… is left empty", () => {
    renderTowers();
    // Ryu Kunai and Ryu Mask ("shirai ryu tower") both show Shirai Ryu Tower picked.
    const picked = (tower: string) => screen.getAllByRole('combobox', { name: 'Tower' }).filter((el) => (el as HTMLSelectElement).value === tower).length;
    expect(picked('Shirai Ryu Tower')).toBe(2);
    // Kori Blade's own box, found from its row, so other cards sharing its tower can't stand in for it.
    const box = () => {
      let row: HTMLElement | null = screen.getAllByTitle('Tap to rename').find((el) => el.textContent === 'Kori Blade')!;
      while (row && !within(row).queryByRole('combobox', { name: 'Tower' })) row = row.parentElement;
      return within(row!).getByRole('combobox', { name: 'Tower' });
    };

    fireEvent.change(box(), { target: { value: 'Shirai Ryu Tower' } });
    expect(towerOf('Kori Blade')).toBe('Shirai Ryu Tower');

    // Add a tower or fix its spelling…, then leaving the box empty: the card keeps its tower.
    pickNewTower(box());
    fireEvent.blur(screen.getByPlaceholderText('Tower name'));
    expect(towerOf('Kori Blade')).toBe('Shirai Ryu Tower');
    // Nor does a name typed and then erased lose it.
    pickNewTower(box());
    const erased = screen.getByPlaceholderText('Tower name');
    fireEvent.change(erased, { target: { value: 'X' } });
    fireEvent.change(erased, { target: { value: '' } });
    fireEvent.blur(erased);
    expect(towerOf('Kori Blade')).toBe('Shirai Ryu Tower');

    // A new name typed there is saved, trimmed (Enter finishes it), and the list then offers it. Lin Kuei Tower is gone:
    // no card names it any more.
    pickNewTower(box());
    const input = screen.getByPlaceholderText('Tower name');
    fireEvent.change(input, { target: { value: ' Thunder Tower ' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect([towerOf('Kori Blade'), options(box())]).toEqual(['Thunder Tower', ['No tower', 'Shirai Ryu Tower', 'Thunder Tower', 'Add a tower or fix its spelling…']]);

    // No tower (the empty choice, once a tower is set) leaves the card with none (filed under Tower not named on Tower gear).
    fireEvent.change(box(), { target: { value: '' } });
    expect(towerOf('Kori Blade')).toBeUndefined();
  });

  // Extended on 2026-10-22 (/ship review): Value: protects=Enter there leaves focus on the Tower list that replaces the box;
  // fails_when=the box is left without moving focus, so it drops to the page; why_new=review (testing); seam=none;
  // no_claim=a real keyboard
  // Generated on 2026-10-22 (/ship test coverage audit, Tower dropdown)
  // Value: protects=a new tower typed in Add card stays chosen once the box is left, and Enter in that box adds the card;
  // fails_when=the list drops a tower no card names yet (showing Choose a tower… while Add saves it), or Enter stops adding;
  // why_new=the test above clicks Add straight from the text box; seam=none; no_claim=the trim on leaving the box, which
  // Add card can't show (its list and Add both trim); the card-row test above checks it
  it('keeps a new tower typed in Add card chosen once the box is left, and adds the card on Enter', () => {
    renderTowers();
    const form = within(screen.getByRole('heading', { name: 'Add card' }).closest('section')!);
    const name = form.getByPlaceholderText('e.g. Sub-Zero, Klassic (name, variant)');
    fireEvent.change(form.getByLabelText('Rarity'), { target: { value: 'epic' } });
    fireEvent.change(form.getByLabelText('Source'), { target: { value: 'tower' } });
    fireEvent.change(name, { target: { value: 'Wrath Hammer' } });
    pickNewTower(form.getByLabelText('Tower'));
    const input = form.getByPlaceholderText('Tower name');
    fireEvent.change(input, { target: { value: ' Thunder Tower ' } });
    fireEvent.blur(input);
    // No card names Thunder Tower yet, so it's offered on its own, ahead of the towers your gear names.
    const list = form.getByLabelText('Tower') as HTMLSelectElement;
    expect([list.value, options(list)]).toEqual(['Thunder Tower', ['No tower', 'Thunder Tower', 'Lin Kuei Tower', 'Shirai Ryu Tower', 'Add a tower or fix its spelling…']]);

    pickNewTower(list);
    fireEvent.change(form.getByPlaceholderText('Tower name'), { target: { value: 'Wind Tower' } });
    fireEvent.keyDown(form.getByPlaceholderText('Tower name'), { key: 'Enter' });
    // Focus moves to the Tower list that replaces the box.
    expect([towerOf('Wrath Hammer'), form.getByLabelText('Tower').tagName, document.activeElement === form.getByLabelText('Tower')]).toEqual(['Wind Tower', 'SELECT', true]);
  });

  // Generated on 2026-10-22 (/ship coverage gate, Tower dropdown)
  // Value: protects=with no tower named yet, Add card's Tower is a plain box whose name is saved, trimmed, on the new card;
  // fails_when=the box isn't offered with no towers, or the typed tower isn't saved; why_new=the older Add card test only
  // finds the box and its sync makes the rarity a character; seam=none; no_claim=none beyond protects
  it('takes a new card\'s tower in a plain box when no tower is named yet', () => {
    const s = defaultState();
    s.cards = [];
    localStorage.setItem('mkmax:v1', JSON.stringify(s));
    render(
      <StoreProvider>
        <PlanProvider>
          <CardsView sub="cards" onSub={() => {}} />
        </PlanProvider>
      </StoreProvider>,
    );
    const form = within(screen.getByRole('heading', { name: 'Add card' }).closest('section')!);
    fireEvent.change(form.getByPlaceholderText('e.g. Sub-Zero, Klassic (name, variant)'), { target: { value: 'Kori Blade' } });
    fireEvent.change(form.getByLabelText('Rarity'), { target: { value: 'epic' } });
    fireEvent.change(form.getByLabelText('Source'), { target: { value: 'tower' } });
    fireEvent.change(form.getByRole('textbox', { name: 'Tower' }), { target: { value: 'Lin Kuei Tower ' } });
    fireEvent.click(form.getByRole('button', { name: 'Add' }));
    expect(towerOf('Kori Blade')).toBe('Lin Kuei Tower');
  });

  // Generated on 2026-10-22 (/ship review, Tower dropdown)
  // Value: protects=Tower gear files one tower typed with different capitals or spaces under one heading, spelled as the
  // first card has it; fails_when=Tower gear groups by the raw name (or stops trimming), splitting one tower in two;
  // why_new=the Tower gear tests all spell each tower one way; seam=none; no_claim=none beyond protects
  it('files one tower typed two ways under one Tower gear heading', () => {
    const s = defaultState();
    const tower = (id: string, name: string, sourceNote: string) => ({ id, name, rarityId: 'epic', fusion: 1, guest: false, source: 'tower' as const, sourceNote });
    s.cards = [tower('kori', 'Kori Blade', 'Lin Kuei Tower'), tower('fan', 'Frost Fan', 'lin kuei tower ')];
    localStorage.setItem('mkmax:v1', JSON.stringify(s));
    render(
      <StoreProvider>
        <PlanProvider>
          <CardsView sub="towers" onSub={() => {}} />
        </PlanProvider>
      </StoreProvider>,
    );
    const headings = screen.queryAllByRole('heading', { level: 2 }).map((h) => h.textContent).filter((t) => /tower/i.test(t ?? ''));
    expect(headings).toEqual(['Lin Kuei Tower 2 left']);
  });

  // Regression: /ship test coverage audit on 2026-10-22 — with no tower named yet, a card's Tower box became the list at the
  // first letter typed, so only that letter was saved (confirmed red with the `edit ||` text-box condition taken out)
  // Generated on 2026-10-22 (/ship test coverage audit, Tower dropdown)
  // Value: protects=a tower gear card's Tower box takes a whole name when no card names a tower yet; fails_when=the first
  // keystroke saves a tower and the box turns into the list mid-word; why_new=the tests above all start with towers named,
  // and the no-towers test types into Add card, whose draft names no tower; seam=none; no_claim=real focus (jsdom events)
  it("lets a card's Tower box take a whole name when no tower is named yet", () => {
    const s = defaultState();
    s.cards = [{ id: 'kori', name: 'Kori Blade', rarityId: 'epic', fusion: 1, guest: false, source: 'tower' }];
    localStorage.setItem('mkmax:v1', JSON.stringify(s));
    render(
      <StoreProvider>
        <PlanProvider>
          <CardsView sub="cards" onSub={() => {}} />
        </PlanProvider>
      </StoreProvider>,
    );
    // Typed a letter at a time into the box, as a user would, without leaving it.
    const box = screen.getByRole('textbox', { name: 'Tower' });
    for (const typed of ['L', 'Li', 'Lin Kuei Tower']) fireEvent.change(box, { target: { value: typed } });
    expect(towerOf('Kori Blade')).toBe('Lin Kuei Tower');
  });
});

describe('Cards: the Tower list with Undo, a sync and a page switch', () => {
  let update!: ReturnType<typeof useStore>['update'];
  let lastUndo: ReturnType<typeof useStore>['lastUndo'] = null;
  let undo!: ReturnType<typeof useStore>['undo'];
  let dismissUndo!: ReturnType<typeof useStore>['dismissUndo'];
  const tower = (id: string, name: string, sourceNote?: string, fusion = 1) => ({ id, name, rarityId: 'epic', fusion, guest: false, source: 'tower' as const, sourceNote });
  const page = (sub: 'cards' | 'towers') => (
    <StoreProvider>
      <PlanProvider>
        <Grab
          onRender={(store) => {
            update = store.update;
            lastUndo = store.lastUndo;
            undo = store.undo;
            dismissUndo = store.dismissUndo;
          }}
        />
        <CardsView sub={sub} onSub={() => {}} />
      </PlanProvider>
    </StoreProvider>
  );
  function renderPage(cards: ReturnType<typeof defaultState>['cards'], sub: 'cards' | 'towers' = 'cards', tweak?: (s: ReturnType<typeof defaultState>) => void) {
    const s = defaultState();
    s.cards = cards;
    tweak?.(s);
    localStorage.setItem('mkmax:v1', JSON.stringify(s));
    return render(page(sub));
  }
  const towerOf = (name: string) => (JSON.parse(localStorage.getItem('mkmax:v1')!).cards as { name: string; sourceNote?: string }[]).find((c) => c.name === name)?.sourceNote;
  // A card's own Tower box (list or text box), found from its row.
  const boxOf = (name: string) => {
    let row: HTMLElement | null = screen.getAllByTitle('Tap to rename').find((el) => el.textContent === name)!;
    while (row && !within(row).queryByLabelText('Tower')) row = row.parentElement;
    return within(row!).getByLabelText('Tower');
  };
  const pickNewTower = (select: HTMLElement) =>
    fireEvent.change(select, { target: { value: [...(select as HTMLSelectElement).options].find((o) => o.textContent === 'Add a tower or fix its spelling…')!.value } });

  // Generated on 2026-10-22 (/ship Red Team, Tower dropdown)
  // Value: protects=a tower picked from a card's list, or No tower, can be undone, and Enter in its new-tower box leaves
  // focus on the list that replaces it; fails_when=list picks save through the unlabelled patch, or the box's blur drops
  // focus to the page; why_new=picking became one tap (it was typing), and the Enter path was only checked for the saved
  // name; seam=none; no_claim=a phone's native picker
  it("undoes a tower picked from a card's list, and keeps focus on the list after Enter", () => {
    renderPage([tower('kori', 'Kori Blade', 'Lin Kuei Tower'), tower('kunai', 'Ryu Kunai', 'Shirai Ryu Tower')]);
    fireEvent.change(boxOf('Kori Blade'), { target: { value: 'Shirai Ryu Tower' } });
    expect([towerOf('Kori Blade'), lastUndo?.label]).toEqual(['Shirai Ryu Tower', 'Kori Blade: tower set to Shirai Ryu Tower']);
    act(() => undo());
    expect(towerOf('Kori Blade')).toBe('Lin Kuei Tower');
    fireEvent.change(boxOf('Kori Blade'), { target: { value: '' } });
    expect([towerOf('Kori Blade'), lastUndo?.label]).toEqual([undefined, 'Kori Blade: tower removed']);
    act(() => undo());
    expect(towerOf('Kori Blade')).toBe('Lin Kuei Tower');

    pickNewTower(boxOf('Kori Blade'));
    fireEvent.change(boxOf('Kori Blade'), { target: { value: 'Thunder Tower' } });
    fireEvent.keyDown(boxOf('Kori Blade'), { key: 'Enter' });
    // A tower no other card names re-spells nothing, so finishing it offers no Undo.
    expect([towerOf('Kori Blade'), boxOf('Kori Blade').tagName, document.activeElement === boxOf('Kori Blade'), lastUndo]).toEqual(['Thunder Tower', 'SELECT', true, null]);
  });

  // Generated on 2026-10-22 (/ship Red Team, Tower dropdown)
  // Value: protects=a new-tower box left empty doesn't put the old tower back over one a sync brought in, and one left open
  // when Cards is hidden is finished trimmed and closed when Cards is shown again; fails_when=leaving the box writes its
  // old tower whatever the card has now, or the box stays a text box with the untrimmed name after a page switch;
  // why_new=review (Red Team); seam=a grabbed update stands in for the sync, rerender switches the page as App does;
  // no_claim=a real sync
  it('keeps a tower a sync brought in, and finishes a Tower box left open across a page switch', async () => {
    const { rerender } = renderPage([tower('kori', 'Kori Blade', 'Lin Kuei Tower'), tower('kunai', 'Ryu Kunai', 'Shirai Ryu Tower')]);
    pickNewTower(boxOf('Kori Blade'));
    act(() => update((d) => void (d.cards[0].sourceNote = 'Thunder Tower')));
    fireEvent.blur(boxOf('Kori Blade'));
    expect(towerOf('Kori Blade')).toBe('Thunder Tower');
    // Typed and then emptied: the same.
    pickNewTower(boxOf('Kori Blade'));
    fireEvent.change(boxOf('Kori Blade'), { target: { value: 'W' } });
    act(() => update((d) => void (d.cards[0].sourceNote = 'Wind Tower')));
    fireEvent.change(boxOf('Kori Blade'), { target: { value: '' } });
    fireEvent.blur(boxOf('Kori Blade'));
    expect(towerOf('Kori Blade')).toBe('Wind Tower');

    pickNewTower(boxOf('Kori Blade'));
    fireEvent.change(boxOf('Kori Blade'), { target: { value: ' Fire Tower ' } });
    rerender(page('towers'));
    rerender(page('cards'));
    await act(async () => {});
    expect([towerOf('Kori Blade'), boxOf('Kori Blade').tagName]).toEqual(['Fire Tower', 'SELECT']);
  });

  // Generated on 2026-10-22 (/ship review, Tower dropdown)
  // Value: protects=Add card's plain Tower box (no tower named yet) can be emptied after it was left, so Add saves no
  // tower, and Enter on Add card's Tower list adds the card; fails_when=the emptied plain box goes back to the tower typed
  // before, or the list ignores Enter; why_new=the old box added on Enter and could always be cleared; seam=none;
  // no_claim=none beyond protects
  it("lets Add card's plain Tower box be emptied, and adds the card on Enter in the Tower list", () => {
    renderPage([]);
    const form = within(screen.getByRole('heading', { name: 'Add card' }).closest('section')!);
    const name = form.getByPlaceholderText('e.g. Sub-Zero, Klassic (name, variant)');
    fireEvent.change(form.getByLabelText('Rarity'), { target: { value: 'epic' } });
    fireEvent.change(form.getByLabelText('Source'), { target: { value: 'tower' } });
    fireEvent.change(name, { target: { value: 'Kori Blade' } });
    fireEvent.change(form.getByLabelText('Tower'), { target: { value: 'Lin Kuei Tower' } });
    fireEvent.blur(form.getByLabelText('Tower'));
    fireEvent.change(form.getByLabelText('Tower'), { target: { value: '' } });
    fireEvent.blur(form.getByLabelText('Tower'));
    fireEvent.click(form.getByRole('button', { name: 'Add' }));
    expect(towerOf('Kori Blade')).toBeUndefined();

    // Kori Blade names no tower, so name one through it to get the list.
    fireEvent.change(boxOf('Kori Blade'), { target: { value: 'Lin Kuei Tower' } });
    fireEvent.blur(boxOf('Kori Blade'));
    fireEvent.change(form.getByLabelText('Rarity'), { target: { value: 'epic' } });
    fireEvent.change(form.getByLabelText('Source'), { target: { value: 'tower' } });
    fireEvent.change(name, { target: { value: 'Frost Fan' } });
    fireEvent.change(form.getByLabelText('Tower'), { target: { value: 'Lin Kuei Tower' } });
    fireEvent.keyDown(form.getByLabelText('Tower'), { key: 'Enter' });
    expect(towerOf('Frost Fan')).toBe('Lin Kuei Tower');
  });

  // Regression: /ship review pass 2 on 2026-10-22 — Enter in an untouched plain Tower box left a flag set, so that card's
  // list took focus from another card's box mid-word once a tower was named
  // Generated on 2026-10-22 (/ship review, Tower dropdown)
  // Value: protects=Enter in a card's empty plain Tower box doesn't pull focus to it later, so another card's box keeps
  // focus and takes a whole name; fails_when=Enter flags the box for focus whether or not a list replaces it;
  // why_new=review (pass 2, confirmed with a probe); seam=jsdom moves focus on focus(); no_claim=a real keyboard
  it("doesn't pull focus to a card's Tower list after Enter in its empty plain box", () => {
    renderPage([tower('kori', 'Kori Blade'), tower('fan', 'Frost Fan')]);
    fireEvent.keyDown(boxOf('Kori Blade'), { key: 'Enter' });
    const box = boxOf('Frost Fan') as HTMLInputElement;
    box.focus();
    for (const typed of ['L', 'Li', 'Lin Kuei Tower']) fireEvent.change(box, { target: { value: typed } });
    expect([towerOf('Frost Fan'), document.activeElement === box]).toEqual(['Lin Kuei Tower', true]);
  });

  // Generated on 2026-10-22 (/ship review, Tower dropdown)
  // Value: protects=Add card's new-tower box left open when Cards is hidden is closed into the list when Cards is shown
  // again, still showing the typed tower, and Add saves it; fails_when=the box isn't closed when the page is shown again;
  // why_new=the page-switch test above uses a card's row; seam=rerender switches the page as App does; no_claim=the save
  // on hide, which Add card can't show (the box saves as it's typed, and Add trims the tower), so the row test covers it
  it("closes Add card's Tower box left open across a page switch, keeping the typed tower", async () => {
    const { rerender } = renderPage([tower('kunai', 'Ryu Kunai', 'Shirai Ryu Tower')]);
    const form = () => within(screen.getByRole('heading', { name: 'Add card' }).closest('section')!);
    fireEvent.change(form().getByLabelText('Rarity'), { target: { value: 'epic' } });
    fireEvent.change(form().getByLabelText('Source'), { target: { value: 'tower' } });
    fireEvent.change(form().getByPlaceholderText('e.g. Sub-Zero, Klassic (name, variant)'), { target: { value: 'Wrath Hammer' } });
    pickNewTower(form().getByLabelText('Tower'));
    fireEvent.change(form().getByLabelText('Tower'), { target: { value: ' Wind Tower ' } });
    rerender(page('towers'));
    rerender(page('cards'));
    await act(async () => {});
    const list = form().getByLabelText('Tower') as HTMLSelectElement;
    expect([list.tagName, list.value]).toEqual(['SELECT', 'Wind Tower']);
    fireEvent.click(form().getByRole('button', { name: 'Add' }));
    expect(towerOf('Wrath Hammer')).toBe('Wind Tower');
  });

  // Generated on 2026-10-22 (/ship review, Tower dropdown)
  // Value: protects=a Tower gear heading under Below kard threshold is spelled as the Cards Tower list spells it, from
  // the first of all the tower's gear; fails_when=the heading takes the spelling of the first piece the filter shows;
  // why_new=review (maintainability); seam=none; no_claim=none beyond protects
  it('spells a Tower gear heading the same with the filter on', () => {
    renderPage([tower('kori', 'Kori Blade', 'Lin Kuei Tower', 4), tower('fan', 'Frost Fan', 'lin kuei tower')], 'towers', (s) => void (s.rarities.find((r) => r.id === 'epic')!.goal = 'max'));
    fireEvent.change(screen.getByLabelText('Filter tower gear'), { target: { value: 'belowThreshold' } });
    expect(screen.queryAllByRole('heading', { level: 2 }).map((h) => h.textContent).filter((t) => /tower/i.test(t ?? ''))).toEqual(['Lin Kuei Tower 1 below threshold']);
  });

  // Generated on 2026-10-22 (/ship coverage audit, Tower dropdown)
  // Value: protects=changing the source away from Tower gear clears the tower, on a card and in Add card, so going back to
  // Tower gear asks for a tower again and a tower no card names any more leaves the list; fails_when=a source change keeps
  // the old tower (the Tower list skipping other sources makes that easy to miss), so the card or the next card added
  // comes back to Tower gear with it; why_new=no test changes the source of gear with a tower set; seam=none;
  // no_claim=none beyond protects
  it('clears the tower when the source changes, on a card and in Add card', () => {
    renderPage([tower('kori', 'Kori Blade', 'Lin Kuei Tower'), tower('kunai', 'Ryu Kunai', 'Shirai Ryu Tower')]);
    const options = (select: HTMLElement) => [...(select as HTMLSelectElement).options].map((o) => o.textContent);
    const sourceOf = (name: string) => {
      let row: HTMLElement | null = screen.getAllByTitle('Tap to rename').find((el) => el.textContent === name)!;
      while (row && !within(row).queryByLabelText('Source')) row = row.parentElement;
      return within(row!).getByLabelText('Source');
    };
    fireEvent.change(sourceOf('Kori Blade'), { target: { value: 'krypt' } });
    fireEvent.change(sourceOf('Kori Blade'), { target: { value: 'tower' } });
    const box = boxOf('Kori Blade') as HTMLSelectElement;
    expect([towerOf('Kori Blade'), box.value, options(box)]).toEqual([undefined, '', ['Choose a tower…', 'Shirai Ryu Tower', 'Add a tower or fix its spelling…']]);

    const form = within(screen.getByRole('heading', { name: 'Add card' }).closest('section')!);
    fireEvent.change(form.getByLabelText('Rarity'), { target: { value: 'epic' } });
    fireEvent.change(form.getByLabelText('Source'), { target: { value: 'tower' } });
    fireEvent.change(form.getByLabelText('Tower'), { target: { value: 'Shirai Ryu Tower' } });
    fireEvent.change(form.getByLabelText('Source'), { target: { value: 'krypt' } });
    fireEvent.change(form.getByLabelText('Source'), { target: { value: 'tower' } });
    fireEvent.change(form.getByPlaceholderText('e.g. Sub-Zero, Klassic (name, variant)'), { target: { value: 'Ryu Chain' } });
    fireEvent.click(form.getByRole('button', { name: 'Add' }));
    expect([(form.getByLabelText('Tower') as HTMLSelectElement).value, towerOf('Ryu Chain')]).toEqual(['', undefined]);
  });

  // Generated on 2026-10-22 (/ship coverage audit, Tower dropdown); extended by /ship adversarial review on 2026-10-25
  // (run 19) with a tower typed as "Tower not named"
  // Value: protects=tower gear with no tower (or only spaces) is listed under Tower not named on Tower gear, after the
  // named towers even when it has more gear, and a tower someone typed as "Tower not named" stays a tower of its own;
  // fails_when=the heading lookup by the Tower list's spelling loses its fallback, so the unnamed group has no name, it
  // sorts in among the towers, or that typed tower merges into it; why_new=the Tower gear tests all name a tower, and
  // review (adversarial) found the typed name merging; seam=none; no_claim=none beyond protects
  it('lists tower gear with no tower under Tower not named, last', () => {
    renderPage([tower('kori', 'Kori Blade', 'Lin Kuei Tower'), tower('fan', 'Frost Fan'), tower('mask', 'Ryu Mask', '  '), tower('hook', 'Hook Swords', 'tower NOT named')], 'towers');
    expect(screen.queryAllByRole('heading', { level: 2 }).map((h) => h.textContent).filter((t) => /tower/i.test(t ?? ''))).toEqual(['Lin Kuei Tower 1 left', 'tower NOT named 1 left', 'Tower not named 2 left']);
  });
  // Generated on 2026-10-22 (/ship review, Tower dropdown)
  // Value: protects=a tower gear card's source chip names its tower as the Tower list spells it, so a card saved as
  // "shirai ryu tower " doesn't show its tower two ways on one row; fails_when=the chip prints the saved text as it is;
  // why_new=review (maintainability); seam=none; no_claim=none beyond protects
  it("spells a card's tower chip as the Tower list does", () => {
    renderPage([tower('kunai', 'Ryu Kunai', 'Shirai Ryu Tower'), tower('mask', 'Ryu Mask', 'shirai ryu tower ')]);
    let row: HTMLElement | null = screen.getAllByTitle('Tap to rename').find((el) => el.textContent === 'Ryu Mask')!;
    while (row && !within(row).queryByLabelText('Tower')) row = row.parentElement;
    expect([within(row!).queryByText(/^tower: /)?.textContent, (within(row!).getByLabelText('Tower') as HTMLSelectElement).value]).toEqual(['tower: Shirai Ryu Tower', 'Shirai Ryu Tower']);
  });

  // Generated on 2026-10-22 (/ship review, Tower dropdown)
  // Value: protects=retyping a tower in a new spelling on a card whose spelling isn't the one shown fixes it on every
  // visible card, with an Undo that puts every card back, the typed one too, while a list pick re-spells nothing and a card
  // under a removed rarity is left alone; fails_when=the fix only changes the card typed on, Undo leaves the typed card in
  // the new spelling, a list pick re-spells, or a hidden card is re-spelled or counted; why_new=review (Red Team);
  // seam=none; no_claim=none beyond protects
  it('fixes a tower spelling on every card when it is retyped on one, with Undo', () => {
    const options = (select: HTMLElement) => [...(select as HTMLSelectElement).options].map((o) => o.textContent);
    renderPage([{ ...tower('ghost', 'Ghost Blade', 'LIN KUEI TOWER'), rarityId: 'gone' }, tower('kori', 'Kori Blade', 'lin kuei tower'), tower('fan', 'Frost Fan', 'Lin kuei Tower'), tower('kunai', 'Ryu Kunai', 'Shirai Ryu Tower')]);
    // A list pick of the shown spelling changes no other card.
    fireEvent.change(boxOf('Ryu Kunai'), { target: { value: 'lin kuei tower' } });
    expect([towerOf('Frost Fan'), lastUndo?.label]).toEqual(['Lin kuei Tower', 'Ryu Kunai: tower set to lin kuei tower']);
    // Retyped on Frost Fan, whose spelling isn't the one shown.
    pickNewTower(boxOf('Frost Fan'));
    fireEvent.change(boxOf('Frost Fan'), { target: { value: 'Lin Kuei Tower' } });
    fireEvent.keyDown(boxOf('Frost Fan'), { key: 'Enter' });
    expect([['Kori Blade', 'Frost Fan', 'Ryu Kunai', 'Ghost Blade'].map(towerOf), options(boxOf('Kori Blade')), lastUndo?.label]).toEqual([
      ['Lin Kuei Tower', 'Lin Kuei Tower', 'Lin Kuei Tower', 'LIN KUEI TOWER'],
      ['No tower', 'Lin Kuei Tower', 'Add a tower or fix its spelling…'],
      'Fixed the spelling on 2 other cards: Lin Kuei Tower',
    ]);
    act(() => undo());
    expect([['Kori Blade', 'Frost Fan', 'Ryu Kunai'].map(towerOf), options(boxOf('Kori Blade'))]).toEqual([
      ['lin kuei tower', 'Lin kuei Tower', 'lin kuei tower'],
      ['No tower', 'lin kuei tower', 'Add a tower or fix its spelling…'],
    ]);
  });

  // Generated on 2026-10-22 (/ship review, Tower dropdown)
  // Value: protects=retyping the tower on the card whose spelling is shown re-spells the others too, a box left empty
  // re-spells nothing, and typing alone adds no Undo; fails_when=the card typed on counts as the spelling shown (so nothing
  // is re-spelled), an emptied box re-spells, or each key gets an Undo; why_new=review (coverage audit, testing);
  // seam=none; no_claim=none beyond protects
  it('fixes a tower spelling retyped on the card whose spelling is shown, and not from an emptied box', () => {
    renderPage([tower('kori', 'Kori Blade', 'lin kuei tower'), tower('fan', 'Frost Fan', 'Lin kuei Tower')]);
    pickNewTower(boxOf('Frost Fan'));
    fireEvent.blur(boxOf('Frost Fan'));
    expect([towerOf('Kori Blade'), towerOf('Frost Fan'), lastUndo]).toEqual(['lin kuei tower', 'Lin kuei Tower', null]);
    pickNewTower(boxOf('Kori Blade'));
    for (const typed of ['L', 'Lin', 'Lin Kuei Tower']) fireEvent.change(boxOf('Kori Blade'), { target: { value: typed } });
    expect(lastUndo).toBeNull();
    fireEvent.keyDown(boxOf('Kori Blade'), { key: 'Enter' });
    expect([towerOf('Kori Blade'), towerOf('Frost Fan'), lastUndo?.label]).toEqual(['Lin Kuei Tower', 'Lin Kuei Tower', 'Fixed the spelling on 1 other card: Lin Kuei Tower']);
  });

  // Generated on 2026-10-22 (/ship review, Tower dropdown)
  // Value: protects=a tower typed in Add card in a new spelling is fixed on the visible cards naming it when the box is
  // finished (Enter or leaving it), with Undo, a hidden card is left alone, Add keeps that tower for the next card, and a
  // later Add takes the list's current spelling, so a fix made after leaving the box isn't undone; Undo of an Enter that
  // re-spelled and added takes the new card out too, as Undo puts back the whole app, and the bar says so ("Added
  // Frost Fan"); fails_when=Add card doesn't re-spell, re-spells a hidden card, an Add puts an old spelling back on the
  // other cards, or the bar hides that its Undo takes the new card out; why_new=review (Red Team); seam=none;
  // no_claim=none beyond protects
  it('fixes a tower spelling typed in Add card, and never puts an old spelling back on Add', () => {
    renderPage([{ ...tower('ghost', 'Ghost Blade', 'LIN KUEI TOWER'), rarityId: 'gone' }, tower('kori', 'Kori Blade', 'lin kuei tower')]);
    const options = (select: HTMLElement) => [...(select as HTMLSelectElement).options].map((o) => o.textContent);
    const form = within(screen.getByRole('heading', { name: 'Add card' }).closest('section')!);
    const name = form.getByPlaceholderText('e.g. Sub-Zero, Klassic (name, variant)');
    const typeTower = (text: string) => {
      pickNewTower(form.getByLabelText('Tower'));
      fireEvent.change(form.getByPlaceholderText('Tower name'), { target: { value: text } });
    };
    fireEvent.change(form.getByLabelText('Rarity'), { target: { value: 'epic' } });
    fireEvent.change(form.getByLabelText('Source'), { target: { value: 'tower' } });
    expect(options(form.getByLabelText('Tower'))).toEqual(['Choose a tower…', 'lin kuei tower', 'Add a tower or fix its spelling…']);
    fireEvent.change(name, { target: { value: 'Frost Fan' } });
    typeTower('Lin Kuei Tower');
    fireEvent.keyDown(form.getByPlaceholderText('Tower name'), { key: 'Enter' });
    expect([towerOf('Frost Fan'), towerOf('Kori Blade'), towerOf('Ghost Blade'), lastUndo?.label]).toEqual(['Lin Kuei Tower', 'Lin Kuei Tower', 'LIN KUEI TOWER', 'Added Frost Fan · Fixed the spelling on 1 other card: Lin Kuei Tower']);
    // Add keeps the tower for the next card.
    expect((form.getByLabelText('Tower') as HTMLSelectElement).value).toBe('Lin Kuei Tower');
    act(() => undo());
    // The card itself is gone, not only its tower.
    const names = () => (JSON.parse(localStorage.getItem('mkmax:v1')!).cards as { name: string }[]).map((c) => c.name);
    expect([names().includes('Frost Fan'), towerOf('Kori Blade')]).toEqual([false, 'lin kuei tower']);

    // Typed and left, then the tower is fixed on a card before Add: Add keeps to that fix.
    typeTower('LIN KUEI tower');
    fireEvent.blur(form.getByPlaceholderText('Tower name'));
    expect(towerOf('Kori Blade')).toBe('LIN KUEI tower');
    pickNewTower(boxOf('Kori Blade'));
    fireEvent.change(boxOf('Kori Blade'), { target: { value: 'Lin Kuei Tower' } });
    fireEvent.keyDown(boxOf('Kori Blade'), { key: 'Enter' });
    fireEvent.change(name, { target: { value: 'Ice Fan' } });
    fireEvent.click(form.getByRole('button', { name: 'Add' }));
    expect([towerOf('Kori Blade'), towerOf('Ice Fan'), towerOf('Ghost Blade')]).toEqual(['Lin Kuei Tower', 'Lin Kuei Tower', 'LIN KUEI TOWER']);
  });

  // Generated on 2026-10-23 (/ship review, Red Team, Tower dropdown)
  // Value: protects=Enter in a card's plain Tower box (no towers named) that was typed in and emptied leaves the box, as
  // Enter does when a list replaces it; fails_when=Enter always sends focus on to the list, so the same box, still a box
  // as the card has no tower, takes focus back and Enter seems to do nothing; why_new=review (Red Team); seam=none;
  // no_claim=a phone's keyboard closing
  it('leaves an emptied plain Tower box on Enter', () => {
    renderPage([tower('fan', 'Frost Fan')]);
    const box = boxOf('Frost Fan');
    box.focus();
    fireEvent.keyDown(box, { key: 'a' });
    fireEvent.change(box, { target: { value: 'abc' } });
    fireEvent.change(box, { target: { value: '' } });
    fireEvent.keyDown(box, { key: 'Enter' });
    expect([boxOf('Frost Fan').tagName, document.activeElement === boxOf('Frost Fan'), towerOf('Frost Fan')]).toEqual(['INPUT', false, undefined]);
  });

  // Generated on 2026-10-23 (/ship coverage audit, Tower dropdown)
  // Value: protects=Enter in a card's new-tower box left empty (opened and not typed in, or typed in and emptied) keeps the
  // card's tower and leaves focus on the list that replaces the box, so a keyboard user who changes their mind keeps their
  // place; fails_when=the Enter flag counts only typed text, so the box's blur drops focus to the page; why_new=only Enter
  // with a typed name (list) and an emptied plain box (no list) were driven; seam=none; no_claim=a real keyboard
  it("keeps focus on a card's Tower list after Enter in its new-tower box left empty", () => {
    renderPage([tower('kori', 'Kori Blade', 'Lin Kuei Tower')]);
    const enterEmpty = (...typed: string[]) => {
      pickNewTower(boxOf('Kori Blade'));
      for (const text of typed) fireEvent.change(boxOf('Kori Blade'), { target: { value: text } });
      fireEvent.keyDown(boxOf('Kori Blade'), { key: 'Enter' });
      return [boxOf('Kori Blade').tagName, document.activeElement === boxOf('Kori Blade'), towerOf('Kori Blade')];
    };
    expect(enterEmpty()).toEqual(['SELECT', true, 'Lin Kuei Tower']);
    expect(enterEmpty('W', '')).toEqual(['SELECT', true, 'Lin Kuei Tower']);
  });

  // Generated on 2026-10-23 (/ship coverage audit, Tower dropdown)
  // Value: protects=Enter in a card's plain Tower box, after typing the first tower anyone names, puts focus on the list
  // that replaces the box; fails_when=the flag asks whether the box opened on a tower (or what's left in it) instead of
  // whether a list replaces it, so focus drops to the page; why_new=this case was only tested by leaving the box;
  // seam=none; no_claim=a real keyboard
  it("keeps focus on a card's Tower list after Enter in its plain box once a typed name makes it the first tower", () => {
    renderPage([tower('kori', 'Kori Blade')]);
    boxOf('Kori Blade').focus();
    fireEvent.change(boxOf('Kori Blade'), { target: { value: 'Lin Kuei Tower' } });
    fireEvent.keyDown(boxOf('Kori Blade'), { key: 'Enter' });
    expect([boxOf('Kori Blade').tagName, document.activeElement === boxOf('Kori Blade'), towerOf('Kori Blade')]).toEqual(['SELECT', true, 'Lin Kuei Tower']);
  });

  // Generated on 2026-10-23 (/ship review, maintainability, Tower dropdown)
  // Value: protects=Enter in the new-tower box of a card with no tower, while other cards name towers, leaves the card
  // with none and puts focus on the list that replaces the box; fails_when=the flag asks whether the card keeps a tower
  // rather than whether a list replaces the box, so focus drops to the page; why_new=review (maintainability); the test
  // above only has a card with a tower; seam=none; no_claim=a real keyboard
  it("keeps focus on the Tower list after Enter in the empty new-tower box of a card with no tower", () => {
    renderPage([tower('kori', 'Kori Blade', 'Lin Kuei Tower'), tower('fan', 'Frost Fan')]);
    pickNewTower(boxOf('Frost Fan'));
    fireEvent.keyDown(boxOf('Frost Fan'), { key: 'Enter' });
    expect([boxOf('Frost Fan').tagName, document.activeElement === boxOf('Frost Fan'), towerOf('Frost Fan')]).toEqual(['SELECT', true, undefined]);
  });

  // Generated on 2026-10-23 (/ship review, Red Team, Tower dropdown)
  // Value: protects=an Add while any Undo shows (here a card's tower pick) joins it and is named first in the bar, so the
  // Undo that takes the new card out says so; fails_when=only Add card's own re-spell Undo is joined, so undoing the pick
  // silently removes the card just added; why_new=review (Red Team); seam=none; no_claim=none beyond protects
  it('names an Add in whatever Undo shows, such as a tower pick', () => {
    renderPage([tower('kori', 'Kori Blade', 'Lin Kuei Tower'), tower('kunai', 'Ryu Kunai', 'Shirai Ryu Tower')]);
    fireEvent.change(boxOf('Kori Blade'), { target: { value: 'Shirai Ryu Tower' } });
    const form = towerForm();
    fireEvent.change(form.getByPlaceholderText('e.g. Sub-Zero, Klassic (name, variant)'), { target: { value: 'Ice Fan' } });
    fireEvent.click(form.getByRole('button', { name: 'Add' }));
    expect(lastUndo?.label).toBe('Added Ice Fan · Kori Blade: tower set to Shirai Ryu Tower');
    act(() => undo());
    const names = () => (JSON.parse(localStorage.getItem('mkmax:v1')!).cards as { name: string }[]).map((c) => c.name);
    expect([names(), towerOf('Kori Blade')]).toEqual([['Kori Blade', 'Ryu Kunai'], 'Lin Kuei Tower']);
  });

  // Generated on 2026-10-23 (/ship review, state machines, Tower dropdown)
  // Value: protects=an Add after a tab switch still joins and is named in the Undo of Add card's re-spell while it shows,
  // so that Undo never takes out a card it doesn't name; fails_when=the Add only joins an Undo the page remembers, which
  // a tab switch takes down, so the Add comes back unnamed but undone; why_new=review (state machines); seam=none;
  // no_claim=the real tab bar (the page is taken down and put back as App does)
  it("names an Add after a tab switch in the Undo of Add card's re-spell", () => {
    const tree = (show: boolean) => (
      <StoreProvider>
        <PlanProvider>
          <Grab
            onRender={(store) => {
              lastUndo = store.lastUndo;
              undo = store.undo;
            }}
          />
          {show && <CardsView sub="cards" onSub={() => {}} />}
        </PlanProvider>
      </StoreProvider>
    );
    const s = defaultState();
    s.cards = [tower('kori', 'Kori Blade', 'lin kuei tower')];
    localStorage.setItem('mkmax:v1', JSON.stringify(s));
    const { rerender } = render(tree(true));
    let form = towerForm();
    pickNewTower(form.getByLabelText('Tower'));
    fireEvent.change(form.getByPlaceholderText('Tower name'), { target: { value: 'Lin Kuei Tower' } });
    fireEvent.blur(form.getByPlaceholderText('Tower name'));
    rerender(tree(false));
    rerender(tree(true));
    form = towerForm();
    fireEvent.change(form.getByLabelText('Tower'), { target: { value: 'Lin Kuei Tower' } });
    fireEvent.change(form.getByPlaceholderText('e.g. Sub-Zero, Klassic (name, variant)'), { target: { value: 'Ice Fan' } });
    fireEvent.click(form.getByRole('button', { name: 'Add' }));
    expect(lastUndo?.label).toBe('Added Ice Fan · Fixed the spelling on 1 other card: Lin Kuei Tower');
    act(() => undo());
    const names = () => (JSON.parse(localStorage.getItem('mkmax:v1')!).cards as { name: string }[]).map((c) => c.name);
    expect([names(), towerOf('Kori Blade')]).toEqual([['Kori Blade'], 'lin kuei tower']);
  });

  // Generated on 2026-10-23 (/ship review, Red Team, Tower dropdown)
  // Value: protects=an Add only joins an Undo (here Add card's re-spell) while that Undo shows: a plain Add has no Undo, each
  // Add while it shows is named in the bar and taken out by its Undo, and once it's dismissed an Add gets no Undo of its
  // own; fails_when=every Add gets an Undo, a second Add isn't named though Undo takes it out, or an Add after the bar
  // went joins a re-spell no longer offered; why_new=the bar now names the add; seam=none; no_claim=none beyond protects
  it('names each Add in the Undo of Add card\'s re-spell only while that Undo shows', () => {
    renderPage([tower('kori', 'Kori Blade', 'lin kuei tower')]);
    const form = towerForm();
    const name = form.getByPlaceholderText('e.g. Sub-Zero, Klassic (name, variant)');
    const addNamed = (card: string) => {
      fireEvent.change(name, { target: { value: card } });
      fireEvent.click(form.getByRole('button', { name: 'Add' }));
    };
    addNamed('Frost Fan');
    expect([towerOf('Frost Fan'), lastUndo]).toEqual([undefined, null]);

    pickNewTower(form.getByLabelText('Tower'));
    fireEvent.change(form.getByPlaceholderText('Tower name'), { target: { value: 'Lin Kuei Tower' } });
    fireEvent.keyDown(form.getByPlaceholderText('Tower name'), { key: 'Enter' });
    expect(lastUndo?.label).toBe('Fixed the spelling on 1 other card: Lin Kuei Tower');
    addNamed('Ice Fan');
    addNamed('Jade Fan');
    expect(lastUndo?.label).toBe('Added Jade Fan · Added Ice Fan · Fixed the spelling on 1 other card: Lin Kuei Tower');
    act(() => undo());
    const names = () => (JSON.parse(localStorage.getItem('mkmax:v1')!).cards as { name: string }[]).map((c) => c.name);
    expect([names(), towerOf('Kori Blade')]).toEqual([['Kori Blade', 'Frost Fan'], 'lin kuei tower']);

    // Re-spelled again and an Add named; then a new tower, which re-spells nothing, doesn't stop the next Add being named,
    // since the bar's Undo still takes it out.
    pickNewTower(form.getByLabelText('Tower'));
    fireEvent.change(form.getByPlaceholderText('Tower name'), { target: { value: 'Lin Kuei Tower' } });
    fireEvent.blur(form.getByPlaceholderText('Tower name'));
    addNamed('Ice Fan');
    pickNewTower(form.getByLabelText('Tower'));
    fireEvent.change(form.getByPlaceholderText('Tower name'), { target: { value: 'Thunder Tower' } });
    fireEvent.blur(form.getByPlaceholderText('Tower name'));
    addNamed('Jade Fan');
    expect(lastUndo?.label).toBe('Added Jade Fan · Added Ice Fan · Fixed the spelling on 1 other card: Lin Kuei Tower');
    act(() => undo());

    // Re-spelled again, then the bar is dismissed: the next Add has no Undo.
    pickNewTower(form.getByLabelText('Tower'));
    fireEvent.change(form.getByPlaceholderText('Tower name'), { target: { value: 'Lin Kuei Tower' } });
    fireEvent.blur(form.getByPlaceholderText('Tower name'));
    act(() => dismissUndo());
    addNamed('Wrath Hammer');
    expect([towerOf('Wrath Hammer'), lastUndo]).toEqual(['Lin Kuei Tower', null]);
  });

  // Generated on 2026-10-22 (/ship review, Tower dropdown)
  // Value: protects=a card under a removed rarity doesn't spell a Tower gear heading, and a tower gear card with no tower
  // (or only spaces) shows a plain "tower" chip; fails_when=Tower gear spells from every card again, or the chip shows a
  // dangling colon; why_new=review (coverage audit); seam=none; no_claim=none beyond protects
  it('spells Tower gear headings from visible cards, and shows a plain chip for a card with no tower', () => {
    const { unmount } = renderPage([{ ...tower('ghost', 'Ghost Blade', 'LIN KUEI TOWER'), rarityId: 'gone' }, tower('kori', 'Kori Blade', 'lin kuei tower')], 'towers');
    expect(screen.queryAllByRole('heading', { level: 2 }).map((h) => h.textContent).filter((t) => /tower/i.test(t ?? ''))).toEqual(['lin kuei tower 1 left']);
    unmount();
    renderPage([tower('fan', 'Frost Fan'), tower('blank', 'Ryu Blank', '  ')]);
    const chipOf = (card: string) => {
      let row: HTMLElement | null = screen.getAllByTitle('Tap to rename').find((el) => el.textContent === card)!;
      while (row && !within(row).queryByLabelText('Tower')) row = row.parentElement;
      return within(row!).queryByText(/^tower/)?.textContent;
    };
    expect([chipOf('Frost Fan'), chipOf('Ryu Blank')]).toEqual(['tower', 'tower']);
  });

  // Generated on 2026-10-22 (/ship coverage audit, Tower dropdown)
  // Value: protects=a tower first named on a card through Add a tower or fix its spelling…, in a new spelling of a tower other cards name,
  // re-spells them, and its Undo leaves that card with no tower again; fails_when=Undo only puts back a tower the card
  // had, so the card keeps the typed tower; why_new=the Undo tests above retype on cards that already had a tower;
  // seam=none; no_claim=none beyond protects
  it('undoes a re-spell typed on a card that had no tower, leaving it with none', () => {
    renderPage([tower('kori', 'Kori Blade', 'lin kuei tower'), tower('fan', 'Frost Fan')]);
    pickNewTower(boxOf('Frost Fan'));
    fireEvent.change(boxOf('Frost Fan'), { target: { value: 'Lin Kuei Tower' } });
    fireEvent.keyDown(boxOf('Frost Fan'), { key: 'Enter' });
    expect([towerOf('Kori Blade'), towerOf('Frost Fan'), lastUndo?.label]).toEqual(['Lin Kuei Tower', 'Lin Kuei Tower', 'Fixed the spelling on 1 other card: Lin Kuei Tower']);
    act(() => undo());
    expect([towerOf('Kori Blade'), towerOf('Frost Fan')]).toEqual(['lin kuei tower', undefined]);
  });

  // Generated on 2026-10-22 (/ship test coverage audit, Tower dropdown)
  // Value: protects=a card a sync removes while its Tower box is open goes quietly: the box finished as its row leaves
  // saves nothing, re-spells no other card and offers no Undo; fails_when=setTower stops checking the card is still
  // there, so the finish throws or re-spells the other cards for a card that's gone; why_new=the sync tests above change
  // a card's tower, never remove the card; seam=a grabbed update stands in for the sync; no_claim=a real sync
  it("saves nothing when a sync removes a card while its Tower box is open", () => {
    renderPage([tower('kori', 'Kori Blade', 'lin kuei tower'), tower('fan', 'Frost Fan', 'lin kuei tower')]);
    pickNewTower(boxOf('Kori Blade'));
    fireEvent.change(boxOf('Kori Blade'), { target: { value: 'Lin Kuei Tower' } });
    act(() => update((d) => void (d.cards = d.cards.filter((c) => c.id !== 'kori'))));
    const names = (JSON.parse(localStorage.getItem('mkmax:v1')!).cards as { name: string }[]).map((c) => c.name);
    expect([names, towerOf('Frost Fan'), lastUndo]).toEqual([['Frost Fan'], 'lin kuei tower', null]);
  });

  // Regression: /ship review run 4 on 2026-10-22 — Enter in Add card's plain Tower box blurred it, dropping focus to the page
  // Generated on 2026-10-22 (/ship review, Tower dropdown)
  // Value: protects=Enter in Add card's plain Tower box (no tower named yet) keeps focus in the box, whether Add goes
  // through or is refused for an empty name; fails_when=Enter leaves the box before adding, so focus drops to the page;
  // why_new=review (Red Team, confirmed with a probe); seam=jsdom focus; no_claim=a real keyboard
  it("keeps focus in Add card's plain Tower box after Enter", () => {
    renderPage([]);
    const form = within(screen.getByRole('heading', { name: 'Add card' }).closest('section')!);
    fireEvent.change(form.getByLabelText('Rarity'), { target: { value: 'epic' } });
    fireEvent.change(form.getByLabelText('Source'), { target: { value: 'tower' } });
    const box = form.getByLabelText('Tower') as HTMLInputElement;
    box.focus();
    fireEvent.change(box, { target: { value: 'Lin Kuei Tower' } });
    fireEvent.keyDown(box, { key: 'Enter' });
    expect([document.activeElement === box, (JSON.parse(localStorage.getItem('mkmax:v1')!).cards as unknown[]).length]).toEqual([true, 0]);
    fireEvent.change(form.getByPlaceholderText('e.g. Sub-Zero, Klassic (name, variant)'), { target: { value: 'Kori Blade' } });
    box.focus();
    fireEvent.keyDown(box, { key: 'Enter' });
    expect([towerOf('Kori Blade'), document.activeElement === form.getByLabelText('Tower')]).toEqual(['Lin Kuei Tower', true]);
  });

  // Generated on 2026-10-22 (/ship coverage audit, Tower dropdown)
  // Value: protects=finishing Add card's Tower box with a tower no card names offers no Undo, and one left open with a new
  // spelling when Cards is hidden still fixes that spelling on the other cards; fails_when=Add card saves a re-spell that
  // changes nothing ("Fixed the spelling on 0 other cards"), or the hide cleanup skips the re-spell; why_new=review (coverage audit);
  // seam=rerender switches the page as App does; no_claim=real Activity hiding
  it("re-spells from Add card's box only when there's a spelling to fix, even across a page switch", async () => {
    const { rerender } = renderPage([tower('kori', 'Kori Blade', 'lin kuei tower')]);
    const form = () => within(screen.getByRole('heading', { name: 'Add card' }).closest('section')!);
    fireEvent.change(form().getByLabelText('Rarity'), { target: { value: 'epic' } });
    fireEvent.change(form().getByLabelText('Source'), { target: { value: 'tower' } });
    pickNewTower(form().getByLabelText('Tower'));
    fireEvent.change(form().getByPlaceholderText('Tower name'), { target: { value: 'Wind Tower' } });
    fireEvent.blur(form().getByPlaceholderText('Tower name'));
    expect(lastUndo).toBeNull();
    pickNewTower(form().getByLabelText('Tower'));
    fireEvent.change(form().getByPlaceholderText('Tower name'), { target: { value: 'Lin Kuei Tower' } });
    rerender(page('towers'));
    rerender(page('cards'));
    await act(async () => {});
    expect([towerOf('Kori Blade'), lastUndo?.label]).toEqual(['Lin Kuei Tower', 'Fixed the spelling on 1 other card: Lin Kuei Tower']);
  });

  // Generated on 2026-10-22 (/ship review, Tower dropdown)
  // Value: protects=an Enter in Add card's untouched plain Tower box that adds nothing (no name) doesn't leave that box
  // set to take focus later, so a card's Tower box keeps focus and takes a whole name when the first tower is named;
  // fails_when=the focus flag set for Add card's Enter isn't dropped, so Add card's list steals focus mid-word;
  // why_new=review (Red Team fix, focus pattern); seam=jsdom focus; no_claim=a real keyboard
  it("doesn't pull focus to Add card's Tower list after an Enter that added nothing", async () => {
    renderPage([tower('kori', 'Kori Blade')]);
    const form = within(screen.getByRole('heading', { name: 'Add card' }).closest('section')!);
    fireEvent.change(form.getByLabelText('Rarity'), { target: { value: 'epic' } });
    fireEvent.change(form.getByLabelText('Source'), { target: { value: 'tower' } });
    const addBox = form.getByLabelText('Tower');
    addBox.focus();
    fireEvent.keyDown(addBox, { key: 'Enter' });
    await act(async () => {});
    const box = boxOf('Kori Blade') as HTMLInputElement;
    box.focus();
    for (const typed of ['L', 'Li', 'Lin Kuei Tower']) fireEvent.change(box, { target: { value: typed } });
    expect([towerOf('Kori Blade'), document.activeElement === box]).toEqual(['Lin Kuei Tower', true]);
  });

  // Generated on 2026-10-22 (/ship review, Tower dropdown)
  // Value: protects=a tower retyped on a card becomes its spelling on every card naming it another way, even when one of
  // them already had the typed spelling; fails_when=the re-spell decides what's new from one other card's spelling, so a
  // third spelling is left behind; why_new=review (maintainability); seam=none; no_claim=none beyond protects
  it('fixes every other spelling of a tower when it is retyped, however mixed', () => {
    renderPage([tower('kori', 'Kori Blade', 'lin kuei tower'), tower('fan', 'Frost Fan', 'Lin Kuei Tower'), tower('kunai', 'Ryu Kunai', 'lin kuei tower')]);
    pickNewTower(boxOf('Kori Blade'));
    fireEvent.change(boxOf('Kori Blade'), { target: { value: 'Lin Kuei Tower' } });
    fireEvent.keyDown(boxOf('Kori Blade'), { key: 'Enter' });
    expect([['Kori Blade', 'Frost Fan', 'Ryu Kunai'].map(towerOf), lastUndo?.label]).toEqual([['Lin Kuei Tower', 'Lin Kuei Tower', 'Lin Kuei Tower'], 'Fixed the spelling on 1 other card: Lin Kuei Tower']);
  });

  // Generated on 2026-10-22 (/ship review, Tower dropdown)
  // Value: protects=Paste a list saves a tower as the Tower list spells it, on new cards and on cards it updates; a tower
  // no card names yet takes the spelling of the first new card naming it, or failing that the first updated one; a card
  // moved to another tower is updated; a card under a removed rarity doesn't spell a tower; fails_when=a pasted line saves
  // its own capitals (a second spelling comes back), the sync guard stops seeing a move to another tower, or a hidden
  // card's spelling is used; why_new=review (Red Team, testing, coverage audit); seam=none; no_claim=none beyond protects
  it('saves a pasted tower as the Tower list spells it', () => {
    const plain = (id: string, name: string) => ({ id, name, rarityId: 'epic', fusion: 1, guest: false });
    renderPage([
      { ...tower('ghost', 'Ghost Blade', 'WIND TOWER'), rarityId: 'gone' },
      plain('mask', 'Ryu Mask'),
      plain('kunai', 'Ryu Kunai'),
      plain('chain', 'Ryu Chain'),
      tower('kori', 'Kori Blade', 'Lin Kuei Tower'),
      tower('jade', 'Jade Fan', 'Lin Kuei Tower'),
      tower('axe', 'Kori Axe', 'Lin Kuei Tower'),
    ]);
    const form = within(screen.getByRole('heading', { name: 'Add card' }).closest('section')!);
    fireEvent.click(form.getByRole('button', { name: 'Paste a list…' }));
    const lines = [
      'Kori Axe - Epic - Krypt',
      'Ryu Mask - Epic - LIN KUEI TOWER',
      'Ryu Kunai - Epic - FIRE TOWER',
      'Frost Fan - Epic - lin kuei tower - F2',
      'Ice Fan - Epic - fire tower',
      'Wind Fan - Epic - Wind Tower',
      'Ryu Chain - Epic - water tower',
      'Jade Fan - Epic - WATER TOWER',
    ];
    fireEvent.change(document.querySelector('textarea')!, { target: { value: lines.join('\n') } });
    fireEvent.click(form.getByRole('button', { name: 'Add 3, update 5' }));
    expect(['Ryu Mask', 'Frost Fan', 'Kori Blade', 'Ryu Kunai', 'Ice Fan', 'Wind Fan', 'Ryu Chain', 'Jade Fan', 'Ghost Blade'].map(towerOf)).toEqual([
      'Lin Kuei Tower',
      'Lin Kuei Tower',
      'Lin Kuei Tower',
      'fire tower',
      'fire tower',
      'Wind Tower',
      'water tower',
      'water tower',
      'WIND TOWER',
    ]);
    // Extended on 2026-10-22 (/ship test coverage audit, Tower dropdown)
    // Value: protects=a pasted line moving tower gear to Krypt saves it as Krypt with no tower; fails_when=the pasted
    // update runs every update's tower through the Tower list's spelling, so a line with no tower throws or keeps one;
    // why_new=every update above names a tower; seam=none; no_claim=the parser's patch (cardList.test.ts)
    const axe = (JSON.parse(localStorage.getItem('mkmax:v1')!).cards as { name: string; source?: string; sourceNote?: string }[]).find((c) => c.name === 'Kori Axe');
    expect([axe?.source, axe?.sourceNote]).toEqual(['krypt', undefined]);
  });

  // A step through a closed list with a key, as a computer's arrow keys make: the key goes down, the list changes, the key
  // comes up.
  const step = (select: HTMLElement, value: string) => {
    fireEvent.keyDown(select, { key: 'ArrowDown' });
    fireEvent.change(select, { target: { value } });
    fireEvent.keyUp(select, { key: 'ArrowDown' });
  };
  const newTowerValue = (select: HTMLElement) => [...(select as HTMLSelectElement).options].find((o) => o.textContent === 'Add a tower or fix its spelling…')!.value;

  // Generated on 2026-10-22 (/ship adversarial, Tower dropdown)
  // Value: protects=stepping through a card's Tower list with the arrow keys saves only the tower it's left on (or Enter
  // is pressed on), with one Undo back to the tower it had, and stepping onto Add a tower or fix its spelling… opens the box only on
  // Enter; fails_when=each step saves with its own Undo, so Undo can't get back to the tower the card had, or stepping
  // past the last tower turns the list into a text box; why_new=review (adversarial); seam=keyDown, change and keyUp sent
  // in the order a computer's closed list sends them; no_claim=a real browser's key handling
  it('saves a tower stepped to with the keys only when the list is left, with one Undo', () => {
    renderPage([tower('kori', 'Kori Blade', 'Lin Kuei Tower'), tower('kunai', 'Ryu Kunai', 'Shirai Ryu Tower')]);
    step(boxOf('Kori Blade'), '');
    step(boxOf('Kori Blade'), 'Shirai Ryu Tower');
    expect([towerOf('Kori Blade'), (boxOf('Kori Blade') as HTMLSelectElement).value, lastUndo]).toEqual(['Lin Kuei Tower', 'Shirai Ryu Tower', null]);
    fireEvent.blur(boxOf('Kori Blade'));
    expect([towerOf('Kori Blade'), lastUndo?.label]).toEqual(['Shirai Ryu Tower', 'Kori Blade: tower set to Shirai Ryu Tower']);
    act(() => undo());
    expect(towerOf('Kori Blade')).toBe('Lin Kuei Tower');

    // Enter saves the step too; stepping back to the tower it has saves nothing.
    step(boxOf('Kori Blade'), '');
    fireEvent.keyDown(boxOf('Kori Blade'), { key: 'Enter' });
    expect([towerOf('Kori Blade'), lastUndo?.label]).toEqual([undefined, 'Kori Blade: tower removed']);
    act(() => undo());
    step(boxOf('Ryu Kunai'), 'Lin Kuei Tower');
    step(boxOf('Ryu Kunai'), 'Shirai Ryu Tower');
    fireEvent.blur(boxOf('Ryu Kunai'));
    expect([towerOf('Ryu Kunai'), lastUndo]).toEqual(['Shirai Ryu Tower', null]);

    // Add a tower or fix its spelling… stepped onto and left is dropped; Enter on it opens the box.
    step(boxOf('Kori Blade'), newTowerValue(boxOf('Kori Blade')));
    expect(boxOf('Kori Blade').tagName).toBe('SELECT');
    fireEvent.blur(boxOf('Kori Blade'));
    expect([boxOf('Kori Blade').tagName, (boxOf('Kori Blade') as HTMLSelectElement).value, towerOf('Kori Blade')]).toEqual(['SELECT', 'Lin Kuei Tower', 'Lin Kuei Tower']);
    step(boxOf('Kori Blade'), newTowerValue(boxOf('Kori Blade')));
    fireEvent.keyDown(boxOf('Kori Blade'), { key: 'Enter' });
    expect([boxOf('Kori Blade').tagName, towerOf('Kori Blade')]).toEqual(['INPUT', 'Lin Kuei Tower']);
  });

  // Generated on 2026-10-22 (/ship adversarial, Tower dropdown)
  // Value: protects=in Add card a tower stepped to with the keys is taken at once (it has no Undo to fill), while Add a
  // tower or fix its spelling… waits for Enter; fails_when=Add saves the tower before the step, or stepping onto Add a tower or fix its spelling… opens
  // the box; why_new=review (adversarial); seam=keyDown, change and keyUp sent in a closed list's order; no_claim=none
  it("takes Add card's tower stepped to with the keys at once, and opens its new-tower box only on Enter", () => {
    renderPage([tower('kori', 'Kori Blade', 'Lin Kuei Tower'), tower('kunai', 'Ryu Kunai', 'Shirai Ryu Tower')]);
    const form = within(screen.getByRole('heading', { name: 'Add card' }).closest('section')!);
    fireEvent.change(form.getByLabelText('Rarity'), { target: { value: 'epic' } });
    fireEvent.change(form.getByLabelText('Source'), { target: { value: 'tower' } });
    step(form.getByLabelText('Tower'), newTowerValue(form.getByLabelText('Tower')));
    fireEvent.blur(form.getByLabelText('Tower'));
    expect(form.getByLabelText('Tower').tagName).toBe('SELECT');
    step(form.getByLabelText('Tower'), 'Shirai Ryu Tower');
    fireEvent.change(form.getByPlaceholderText('e.g. Sub-Zero, Klassic (name, variant)'), { target: { value: 'Ryu Chain' } });
    fireEvent.click(form.getByRole('button', { name: 'Add' }));
    expect(towerOf('Ryu Chain')).toBe('Shirai Ryu Tower');

    step(form.getByLabelText('Tower'), newTowerValue(form.getByLabelText('Tower')));
    fireEvent.keyDown(form.getByLabelText('Tower'), { key: 'Enter' });
    expect([form.getByLabelText('Tower').tagName, towerOf('Ryu Chain'), JSON.parse(localStorage.getItem('mkmax:v1')!).cards.length]).toEqual(['INPUT', 'Shirai Ryu Tower', 3]);
  });

  // Generated on 2026-10-22 (/ship adversarial, Tower dropdown)
  // Value: protects=a tower name typed in a card's new-tower box is finished when the app is hidden (a phone may close it
  // there), fixing its spelling on the other cards with Undo, while the box stays open with the name; leaving it later
  // saves no second Undo; fails_when=only a blur finishes the box, so a closed app keeps two spellings, or hiding closes
  // the box mid-name; why_new=review (adversarial); seam=document.visibilityState mocked; no_claim=a phone closing the app
  it('finishes a typed tower name when the app is hidden, and keeps the box open', () => {
    renderPage([tower('kori', 'Kori Blade', 'lin kuei tower'), tower('fan', 'Frost Fan', 'lin kuei tower')]);
    pickNewTower(boxOf('Kori Blade'));
    fireEvent.change(boxOf('Kori Blade'), { target: { value: 'Lin Kuei Tower ' } });
    const hidden = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
    act(() => void document.dispatchEvent(new Event('visibilitychange')));
    expect([towerOf('Kori Blade'), towerOf('Frost Fan'), lastUndo?.label, (boxOf('Kori Blade') as HTMLInputElement).value]).toEqual(['Lin Kuei Tower', 'Lin Kuei Tower', 'Fixed the spelling on 1 other card: Lin Kuei Tower', 'Lin Kuei Tower ']);
    hidden.mockReturnValue('visible');
    act(() => void document.dispatchEvent(new Event('visibilitychange')));
    const respell = lastUndo;
    fireEvent.blur(boxOf('Kori Blade'));
    expect([towerOf('Kori Blade'), boxOf('Kori Blade').tagName, lastUndo === respell]).toEqual(['Lin Kuei Tower', 'SELECT', true]);
    act(() => undo());
    expect([towerOf('Kori Blade'), towerOf('Frost Fan')]).toEqual(['lin kuei tower', 'lin kuei tower']);
  });

  /** Sets what the page reports for document.visibilityState, then sends the event the app listens for. */
  const appShows = (state: 'visible' | 'hidden') => {
    vi.spyOn(document, 'visibilityState', 'get').mockReturnValue(state);
    act(() => void document.dispatchEvent(new Event('visibilitychange')));
  };
  /** Add card's form, set to a tower gear piece so its Tower list shows. */
  const towerForm = () => {
    const form = within(screen.getByRole('heading', { name: 'Add card' }).closest('section')!);
    fireEvent.change(form.getByLabelText('Rarity'), { target: { value: 'epic' } });
    fireEvent.change(form.getByLabelText('Source'), { target: { value: 'tower' } });
    return form;
  };
  /** Add a tower or fix its spelling…, then a name typed and erased: the box is open and empty. */
  const emptiedBox = (select: HTMLElement, box: () => HTMLElement) => {
    pickNewTower(select);
    fireEvent.change(box(), { target: { value: 'W' } });
    fireEvent.change(box(), { target: { value: '' } });
  };

  // Generated on 2026-10-22 (/ship review, state matrix, Tower dropdown)
  // Value: protects=a tower stepped to with the keys on a card's list is saved by Enter (with Undo) and No tower by
  // leaving the list, stepping back to the card's tower saves nothing on Enter, and a click after Tab left the list saves
  // at once (and opens Add a tower or fix its spelling…); fails_when=Enter or leaving drops a held step, a step back offers an Undo, or a
  // Tab leaves the key flag set so the next click is held; why_new=review (state machines, testing); seam=keyDown, change
  // and keyUp sent in a closed list's order, pointerDown for a click; no_claim=a real browser's key handling
  it('settles a held step on Enter or leaving, and a click after Tab saves at once', () => {
    renderPage([tower('kori', 'Kori Blade', 'Lin Kuei Tower'), tower('kunai', 'Ryu Kunai', 'Shirai Ryu Tower')]);
    step(boxOf('Kori Blade'), 'Shirai Ryu Tower');
    expect(towerOf('Kori Blade')).toBe('Lin Kuei Tower');
    fireEvent.keyDown(boxOf('Kori Blade'), { key: 'Enter' });
    expect([towerOf('Kori Blade'), lastUndo?.label]).toEqual(['Shirai Ryu Tower', 'Kori Blade: tower set to Shirai Ryu Tower']);
    act(() => undo());
    step(boxOf('Kori Blade'), '');
    fireEvent.blur(boxOf('Kori Blade'));
    expect([towerOf('Kori Blade'), lastUndo?.label]).toEqual([undefined, 'Kori Blade: tower removed']);
    act(() => undo());
    step(boxOf('Ryu Kunai'), 'Lin Kuei Tower');
    step(boxOf('Ryu Kunai'), 'Shirai Ryu Tower');
    fireEvent.keyDown(boxOf('Ryu Kunai'), { key: 'Enter' });
    expect([towerOf('Ryu Kunai'), lastUndo]).toEqual(['Shirai Ryu Tower', null]);

    // Tab goes down here and comes up on whatever takes focus next.
    fireEvent.keyDown(boxOf('Kori Blade'), { key: 'Tab' });
    fireEvent.blur(boxOf('Kori Blade'));
    fireEvent.pointerDown(boxOf('Kori Blade'));
    fireEvent.change(boxOf('Kori Blade'), { target: { value: 'Shirai Ryu Tower' } });
    expect([towerOf('Kori Blade'), lastUndo?.label]).toEqual(['Shirai Ryu Tower', 'Kori Blade: tower set to Shirai Ryu Tower']);
    fireEvent.keyDown(boxOf('Kori Blade'), { key: 'Tab' });
    fireEvent.blur(boxOf('Kori Blade'));
    fireEvent.pointerDown(boxOf('Kori Blade'));
    pickNewTower(boxOf('Kori Blade'));
    expect(boxOf('Kori Blade').tagName).toBe('INPUT');
  });

  // Generated on 2026-10-22 (/ship review, state matrix, Tower dropdown); extended by /ship review on 2026-10-25 (run 19
  // pass 3, state machines) with an emptied box opened on no tower that a sync gives a tower
  // Value: protects=leaving a card's box with a new spelling re-spells the other cards with one Undo that puts all back;
  // Enter in an emptied box keeps the tower it opened on; Enter keeps a tower a sync brought in meanwhile, re-spelling
  // nothing; Enter in Add card's emptied box adds the card with the tower picked before; leaving an emptied box that
  // opened on no tower keeps a tower a sync gave the card meanwhile, with no Undo; fails_when=leaving re-spells without
  // Undo or Undo misses the typed card, an emptied box clears the tower, the sync guard is skipped on Enter or for an
  // emptied box, or Add card's emptied box adds with no tower; why_new=review (state machines); seam=a sync made with
  // the store's update; no_claim=none beyond protects
  it('finishes a box left or Entered in each case: a re-spell, emptied, a sync meanwhile, and Add card', () => {
    renderPage([tower('kori', 'Kori Blade', 'lin kuei tower'), tower('fan', 'Frost Fan', 'lin kuei tower'), tower('kunai', 'Ryu Kunai', 'Shirai Ryu Tower'), tower('ice', 'Ice Blade')]);
    pickNewTower(boxOf('Kori Blade'));
    fireEvent.change(boxOf('Kori Blade'), { target: { value: 'Lin Kuei Tower' } });
    fireEvent.blur(boxOf('Kori Blade'));
    expect([towerOf('Kori Blade'), towerOf('Frost Fan'), lastUndo?.label]).toEqual(['Lin Kuei Tower', 'Lin Kuei Tower', 'Fixed the spelling on 1 other card: Lin Kuei Tower']);
    act(() => undo());
    expect([towerOf('Kori Blade'), towerOf('Frost Fan')]).toEqual(['lin kuei tower', 'lin kuei tower']);

    emptiedBox(boxOf('Ryu Kunai'), () => boxOf('Ryu Kunai'));
    fireEvent.keyDown(boxOf('Ryu Kunai'), { key: 'Enter' });
    expect([towerOf('Ryu Kunai'), lastUndo, boxOf('Ryu Kunai').tagName]).toEqual(['Shirai Ryu Tower', null, 'SELECT']);

    pickNewTower(boxOf('Ryu Kunai'));
    fireEvent.change(boxOf('Ryu Kunai'), { target: { value: 'Lin Kuei Tower' } });
    act(() => update((d) => void (d.cards.find((c) => c.id === 'kunai')!.sourceNote = 'Thunder Tower')));
    fireEvent.keyDown(boxOf('Ryu Kunai'), { key: 'Enter' });
    expect([towerOf('Ryu Kunai'), towerOf('Kori Blade'), towerOf('Frost Fan'), lastUndo]).toEqual(['Thunder Tower', 'lin kuei tower', 'lin kuei tower', null]);

    const form = towerForm();
    fireEvent.change(form.getByPlaceholderText('e.g. Sub-Zero, Klassic (name, variant)'), { target: { value: 'Ice Fan' } });
    fireEvent.change(form.getByLabelText('Tower'), { target: { value: 'Thunder Tower' } });
    emptiedBox(form.getByLabelText('Tower'), () => form.getByPlaceholderText('Tower name'));
    fireEvent.keyDown(form.getByPlaceholderText('Tower name'), { key: 'Enter' });
    expect([towerOf('Ice Fan'), lastUndo]).toEqual(['Thunder Tower', null]);

    // An emptied box that opened on no tower, left after a sync gave the card one: the synced tower stays.
    emptiedBox(boxOf('Ice Blade'), () => boxOf('Ice Blade'));
    act(() => update((d) => void (d.cards.find((c) => c.id === 'ice')!.sourceNote = 'Wind Tower')));
    fireEvent.blur(boxOf('Ice Blade'));
    expect([towerOf('Ice Blade'), lastUndo, boxOf('Ice Blade').tagName]).toEqual(['Wind Tower', null, 'SELECT']);
  });

  // Generated on 2026-10-22 (/ship review, state matrix, Tower dropdown); extended by /ship review on 2026-10-25 (run 19
  // pass 3, state machines) with an emptied box opened on no tower
  // Value: protects=switching to Tower gear with a box open finishes it as leaving it would: a new spelling re-spells the
  // other cards with Undo, an emptied box keeps the tower (or leaves none, saving nothing, if it opened on none), a tower
  // a sync brought in stands, and Add card's emptied box goes back to the tower picked before; each box is the list
  // again on return; fails_when=the page switch skips the re-spell or its Undo, clears the tower, puts a name typed and
  // erased on a card that had none, overwrites the synced tower, or leaves the box open; why_new=review (state
  // machines); seam=Activity hides the page (rerender to Tower gear and back); no_claim=none beyond protects
  it('finishes a box left open across a switch to Tower gear, in each case', async () => {
    const { rerender } = renderPage([tower('kori', 'Kori Blade', 'lin kuei tower'), tower('fan', 'Frost Fan', 'lin kuei tower'), tower('kunai', 'Ryu Kunai', 'Shirai Ryu Tower'), tower('ice', 'Ice Blade')]);
    const away = async () => {
      rerender(page('towers'));
      rerender(page('cards'));
      await act(async () => {});
    };
    pickNewTower(boxOf('Kori Blade'));
    fireEvent.change(boxOf('Kori Blade'), { target: { value: 'Lin Kuei Tower ' } });
    await away();
    expect([towerOf('Kori Blade'), towerOf('Frost Fan'), lastUndo?.label, boxOf('Kori Blade').tagName]).toEqual(['Lin Kuei Tower', 'Lin Kuei Tower', 'Fixed the spelling on 1 other card: Lin Kuei Tower', 'SELECT']);
    act(() => undo());
    expect([towerOf('Kori Blade'), towerOf('Frost Fan')]).toEqual(['lin kuei tower', 'lin kuei tower']);

    emptiedBox(boxOf('Ryu Kunai'), () => boxOf('Ryu Kunai'));
    await away();
    expect([towerOf('Ryu Kunai'), lastUndo, boxOf('Ryu Kunai').tagName]).toEqual(['Shirai Ryu Tower', null, 'SELECT']);

    pickNewTower(boxOf('Ryu Kunai'));
    fireEvent.change(boxOf('Ryu Kunai'), { target: { value: 'Lin Kuei Tower' } });
    act(() => update((d) => void (d.cards.find((c) => c.id === 'kunai')!.sourceNote = 'Thunder Tower')));
    await away();
    expect([towerOf('Ryu Kunai'), towerOf('Kori Blade'), towerOf('Frost Fan'), lastUndo]).toEqual(['Thunder Tower', 'lin kuei tower', 'lin kuei tower', null]);

    const form = towerForm();
    fireEvent.change(form.getByLabelText('Tower'), { target: { value: 'Thunder Tower' } });
    emptiedBox(form.getByLabelText('Tower'), () => form.getByPlaceholderText('Tower name'));
    await away();
    const after = within(screen.getByRole('heading', { name: 'Add card' }).closest('section')!).getByLabelText('Tower') as HTMLSelectElement;
    expect([after.tagName, after.value, lastUndo]).toEqual(['SELECT', 'Thunder Tower', null]);

    // An emptied box that opened on no tower leaves none and saves nothing.
    const stamp = () => JSON.parse(localStorage.getItem('mkmax:v1')!).updatedAt;
    emptiedBox(boxOf('Ice Blade'), () => boxOf('Ice Blade'));
    const before = stamp();
    await away();
    expect([towerOf('Ice Blade'), stamp(), lastUndo, boxOf('Ice Blade').tagName]).toEqual([undefined, before, null, 'SELECT']);
  });

  // Generated on 2026-10-23 (/ship review, state machines and Red Team, Tower dropdown)
  // Value: protects=a page switch that gives the list no blur (a swipe to another tab) settles a tower step held by the
  // keys as leaving the list does (a tower saved with Undo, No tower taking it off, the name box's option dropped), and
  // a box left open is finished and closed while the page is hidden; fails_when=the switch only finishes an open box, so
  // the list shows a tower the card doesn't have, or a hidden box stays open; why_new=review (state machines, Red Team);
  // seam=Activity hides the page (rerender to Tower gear and back), keyDown, change and keyUp in a closed list's order;
  // no_claim=a real swipe
  it('settles a held step across a page switch, and closes an open box while the page is hidden', async () => {
    const { rerender } = renderPage([tower('kori', 'Kori Blade', 'Lin Kuei Tower'), tower('kunai', 'Ryu Kunai', 'Shirai Ryu Tower')]);
    const away = async () => {
      rerender(page('towers'));
      rerender(page('cards'));
      await act(async () => {});
    };
    step(boxOf('Kori Blade'), 'Shirai Ryu Tower');
    expect([(boxOf('Kori Blade') as HTMLSelectElement).value, towerOf('Kori Blade')]).toEqual(['Shirai Ryu Tower', 'Lin Kuei Tower']);
    await away();
    expect([towerOf('Kori Blade'), lastUndo?.label, (boxOf('Kori Blade') as HTMLSelectElement).value]).toEqual(['Shirai Ryu Tower', 'Kori Blade: tower set to Shirai Ryu Tower', 'Shirai Ryu Tower']);

    step(boxOf('Ryu Kunai'), '');
    await away();
    expect([towerOf('Ryu Kunai'), lastUndo?.label]).toEqual([undefined, 'Ryu Kunai: tower removed']);

    step(boxOf('Kori Blade'), newTowerValue(boxOf('Kori Blade')));
    await away();
    expect([towerOf('Kori Blade'), boxOf('Kori Blade').tagName]).toEqual(['Shirai Ryu Tower', 'SELECT']);

    // A box left open is finished and closed while the page is hidden, not only once it's shown again.
    pickNewTower(boxOf('Kori Blade'));
    fireEvent.change(boxOf('Kori Blade'), { target: { value: 'Wind Tower' } });
    rerender(page('towers'));
    await act(async () => {});
    expect([towerOf('Kori Blade'), boxOf('Kori Blade').tagName]).toEqual(['Wind Tower', 'SELECT']);
  });

  // Generated on 2026-10-23 (/ship review, state machines, Tower dropdown); extended by /ship review on 2026-10-25 (run
  // 18 pass 2, state machines) with a held Add a tower or fix its spelling…
  // Value: protects=a tower step held by the keys, a held No tower, or a held Add a tower or fix its spelling… is dropped
  // when a sync takes the card off tower gear and its list goes away: nothing is saved on the card and no Undo shows;
  // fails_when=the list's cleanup settles the held step as a page switch does, writing a tower (or the name box's option
  // itself) onto a Krypt card with a stray "tower set to" Undo; why_new=review (state machines): the page-switch settle
  // also runs when the list unmounts, and the name box's option was then untested; seam=a sync made with the store's
  // update; no_claim=none beyond protects
  it('drops a held step when a sync takes the card off tower gear', () => {
    renderPage([tower('kori', 'Kori Blade', 'Lin Kuei Tower'), tower('kunai', 'Ryu Kunai', 'Shirai Ryu Tower'), tower('fan', 'Frost Fan', 'Lin Kuei Tower')]);
    const offTowers = (id: string) =>
      act(() =>
        update((d) => {
          const c = d.cards.find((x) => x.id === id)!;
          c.source = 'krypt';
          delete c.sourceNote;
        }),
      );
    const saved = (id: string) => (JSON.parse(localStorage.getItem('mkmax:v1')!).cards as { id: string; source?: string; sourceNote?: string }[]).find((c) => c.id === id)!;
    step(boxOf('Kori Blade'), 'Shirai Ryu Tower');
    offTowers('kori');
    expect([saved('kori').source, saved('kori').sourceNote, lastUndo]).toEqual(['krypt', undefined, null]);
    step(boxOf('Ryu Kunai'), '');
    offTowers('kunai');
    expect([saved('kunai').source, saved('kunai').sourceNote, lastUndo]).toEqual(['krypt', undefined, null]);
    step(boxOf('Frost Fan'), newTowerValue(boxOf('Frost Fan')));
    offTowers('fan');
    expect([saved('fan').source, saved('fan').sourceNote, lastUndo]).toEqual(['krypt', undefined, null]);
  });

  // Generated on 2026-10-25 (/ship review, run 18 pass 2, state machines); extended by /ship review on 2026-10-25 (run
  // 19 pass 3, state machines) with a held tower
  // Value: protects=a step held by the keys settles as leaving the list says even when a sync changes the card's tower
  // meanwhile: a held No tower can't drop out of the list, so leaving takes the synced tower off with the usual "tower
  // removed" Undo, which brings the synced tower back; a held tower still in the list is saved on leaving with the usual
  // "tower set to" Undo, which also brings the synced tower back; a held Add a tower or fix its spelling… is dropped on
  // leaving, so the synced tower stands, no Undo shows and the list stays a list; fails_when=a sync drops a held No
  // tower or tower, so leaving saves nothing the list showed, or leaving saves the name box's option as a tower or opens
  // the box; why_new=review (state machines): held steps were only tested against a sync that took their option out of
  // the list or the card off tower gear; seam=a sync made with the store's update, keyDown, change and keyUp in a closed
  // list's order; no_claim=a real sync
  it("settles a held tower, No tower or name box option as usual when a sync changes the card's tower", () => {
    renderPage([tower('kori', 'Kori Blade', 'Lin Kuei Tower'), tower('kunai', 'Ryu Kunai', 'Shirai Ryu Tower')]);
    const sync = (to: string) => act(() => update((d) => void (d.cards.find((c) => c.id === 'kori')!.sourceNote = to)));
    step(boxOf('Kori Blade'), '');
    sync('Thunder Tower');
    fireEvent.blur(boxOf('Kori Blade'));
    expect([towerOf('Kori Blade'), lastUndo?.label]).toEqual([undefined, 'Kori Blade: tower removed']);
    act(() => undo());
    expect(towerOf('Kori Blade')).toBe('Thunder Tower');

    step(boxOf('Kori Blade'), newTowerValue(boxOf('Kori Blade')));
    sync('Wind Tower');
    fireEvent.blur(boxOf('Kori Blade'));
    expect([towerOf('Kori Blade'), lastUndo, boxOf('Kori Blade').tagName]).toEqual(['Wind Tower', null, 'SELECT']);

    // A held tower still in the list is saved over the synced one on leaving, and its Undo brings the synced one back.
    step(boxOf('Kori Blade'), 'Shirai Ryu Tower');
    sync('Thunder Tower');
    expect([towerOf('Kori Blade'), (boxOf('Kori Blade') as HTMLSelectElement).value]).toEqual(['Thunder Tower', 'Shirai Ryu Tower']);
    fireEvent.blur(boxOf('Kori Blade'));
    expect([towerOf('Kori Blade'), lastUndo?.label]).toEqual(['Shirai Ryu Tower', 'Kori Blade: tower set to Shirai Ryu Tower']);
    act(() => undo());
    expect(towerOf('Kori Blade')).toBe('Thunder Tower');
  });

  // Generated on 2026-10-25 (/ship review, run 18 pass 2, state machines); extended by /ship review on 2026-10-25 (run
  // 19 pass 3, state machines) with a box opened on no tower
  // Value: protects=a card's emptied name box, finished as its list goes away because a sync took the card off tower
  // gear or removed it, saves nothing, whether it opened on a tower or on none: no tower goes back on a Krypt card, no
  // other card's tower changes and no Undo shows; fails_when=the finish skips its checks that the card is still there,
  // still tower gear and still on the tower the box last saved, so the tower the box opened on is written onto a Krypt
  // card, a removed card makes the finish throw, or a finish that changes nothing is saved on a Krypt card;
  // why_new=review (state machines): an open box was only tested against a sync that changed its tower or removed the
  // card with a name typed; seam=a sync made with the store's update, SyncLoop.nextStamp spied to count saves;
  // no_claim=a real sync
  it('saves nothing from an emptied name box when a sync takes the card off tower gear or removes it', () => {
    renderPage([tower('kori', 'Kori Blade', 'Lin Kuei Tower'), tower('fan', 'Frost Fan', 'lin kuei tower'), tower('kunai', 'Ryu Kunai', 'Shirai Ryu Tower'), tower('ice', 'Ice Blade')]);
    const cards = () => JSON.parse(localStorage.getItem('mkmax:v1')!).cards as { id: string; source?: string; sourceNote?: string }[];
    emptiedBox(boxOf('Kori Blade'), () => boxOf('Kori Blade'));
    let stamps = vi.spyOn(SyncLoop.prototype, 'nextStamp');
    act(() =>
      update((d) => {
        const c = d.cards.find((x) => x.id === 'kori')!;
        c.source = 'krypt';
        delete c.sourceNote;
      }),
    );
    const kori = cards().find((c) => c.id === 'kori')!;
    expect([kori.source, kori.sourceNote, towerOf('Frost Fan'), towerOf('Ryu Kunai'), lastUndo, stamps.mock.calls.length]).toEqual(['krypt', undefined, 'lin kuei tower', 'Shirai Ryu Tower', null, 1]);

    emptiedBox(boxOf('Ryu Kunai'), () => boxOf('Ryu Kunai'));
    stamps.mockRestore();
    stamps = vi.spyOn(SyncLoop.prototype, 'nextStamp');
    act(() => update((d) => void (d.cards = d.cards.filter((c) => c.id !== 'kunai'))));
    expect([cards().map((c) => c.id), towerOf('Frost Fan'), lastUndo, stamps.mock.calls.length]).toEqual([['kori', 'fan', 'ice'], 'lin kuei tower', null, 1]);

    // A box that opened on no tower, emptied, as a sync takes its card off tower gear.
    emptiedBox(boxOf('Ice Blade'), () => boxOf('Ice Blade'));
    stamps.mockRestore();
    stamps = vi.spyOn(SyncLoop.prototype, 'nextStamp');
    act(() =>
      update((d) => {
        const c = d.cards.find((x) => x.id === 'ice')!;
        c.source = 'krypt';
        delete c.sourceNote;
      }),
    );
    const ice = cards().find((c) => c.id === 'ice')!;
    expect([ice.source, 'sourceNote' in ice, towerOf('Frost Fan'), lastUndo, stamps.mock.calls.length]).toEqual(['krypt', false, 'lin kuei tower', null, 1]);
  });

  // Generated on 2026-10-23 (/ship review, Red Team, Tower dropdown)
  // Value: protects=a Tower box blurred because the window lost focus (Chrome does this when you switch to another app
  // or tab) stays open with what was typed, re-spelling nothing, and is finished as usual once it's left in the page;
  // fails_when=the window's blur finishes the half-typed name and closes the box, so a name being copied from elsewhere
  // is saved half typed; why_new=review (Red Team): jsdom fires no blur on switching apps; seam=document.hasFocus mocked;
  // no_claim=a real browser's order of blur and visibilitychange
  it('keeps a Tower box open when the window loses focus, and finishes it when it is left', () => {
    renderPage([tower('kori', 'Kori Blade', 'Lin Kuei Tower'), tower('fan', 'Frost Fan', 'lin kuei tower')]);
    pickNewTower(boxOf('Kori Blade'));
    fireEvent.change(boxOf('Kori Blade'), { target: { value: 'Lin Kuei Tow' } });
    vi.mocked(document.hasFocus).mockReturnValue(false);
    fireEvent.blur(boxOf('Kori Blade'));
    expect([boxOf('Kori Blade').tagName, (boxOf('Kori Blade') as HTMLInputElement).value, towerOf('Frost Fan'), lastUndo]).toEqual(['INPUT', 'Lin Kuei Tow', 'lin kuei tower', null]);
    vi.mocked(document.hasFocus).mockReturnValue(true);
    fireEvent.change(boxOf('Kori Blade'), { target: { value: 'Lin Kuei Tower' } });
    fireEvent.blur(boxOf('Kori Blade'));
    expect([boxOf('Kori Blade').tagName, towerOf('Frost Fan'), lastUndo?.label]).toEqual(['SELECT', 'Lin Kuei Tower', 'Fixed the spelling on 1 other card: Lin Kuei Tower']);
  });

  // Generated on 2026-10-23 (/ship review, state machines, Tower dropdown); extended by /ship review on 2026-10-25 (run
  // 19 pass 3, state machines) with emptied name boxes opened on a tower and on none
  // Value: protects=a Tower box left open by switching apps stays open when focus comes back to it, and is finished
  // and closed as leaving does (re-spelling with Undo) when the window comes back with focus elsewhere, for a card's
  // name box, a card's plain box and Add card's box; an emptied name box goes back to the tower it opened on, or to none
  // with nothing saved, with no Undo; fails_when=nothing finishes a box whose window blur was ignored, so it stays open
  // and unfocused with its name never finished, or finishing an emptied box clears the tower it opened on or puts back
  // a name typed and erased; why_new=review (state machines); seam=document.hasFocus mocked, the window's focus event
  // sent by hand; no_claim=a real browser's focus restore
  it('finishes a box left open by switching apps once the window is back with focus elsewhere', async () => {
    const awayAndBack = async (box: HTMLElement, focusBack: boolean) => {
      vi.mocked(document.hasFocus).mockReturnValue(false);
      box.focus();
      box.blur();
      vi.mocked(document.hasFocus).mockReturnValue(true);
      if (focusBack) box.focus();
      window.dispatchEvent(new Event('focus'));
      await act(async () => void (await new Promise((r) => setTimeout(r, 0))));
    };
    const { unmount } = renderPage([tower('kori', 'Kori Blade', 'Lin Kuei Tower'), tower('fan', 'Frost Fan', 'lin kuei tower'), tower('ice', 'Ice Blade')]);
    pickNewTower(boxOf('Kori Blade'));
    fireEvent.change(boxOf('Kori Blade'), { target: { value: 'Lin Kuei Tower ' } });
    await awayAndBack(boxOf('Kori Blade'), true);
    expect([boxOf('Kori Blade').tagName, towerOf('Frost Fan')]).toEqual(['INPUT', 'lin kuei tower']);
    await awayAndBack(boxOf('Kori Blade'), false);
    expect([boxOf('Kori Blade').tagName, towerOf('Frost Fan'), lastUndo?.label]).toEqual(['SELECT', 'Lin Kuei Tower', 'Fixed the spelling on 1 other card: Lin Kuei Tower']);

    // An emptied name box goes back to the tower it opened on, or to none if it opened on none, with no Undo.
    act(() => dismissUndo());
    emptiedBox(boxOf('Kori Blade'), () => boxOf('Kori Blade'));
    await awayAndBack(boxOf('Kori Blade'), false);
    expect([towerOf('Kori Blade'), boxOf('Kori Blade').tagName, lastUndo]).toEqual(['Lin Kuei Tower', 'SELECT', null]);
    const stamp = () => JSON.parse(localStorage.getItem('mkmax:v1')!).updatedAt;
    emptiedBox(boxOf('Ice Blade'), () => boxOf('Ice Blade'));
    const before = stamp();
    await awayAndBack(boxOf('Ice Blade'), false);
    expect([towerOf('Ice Blade'), stamp(), boxOf('Ice Blade').tagName, lastUndo]).toEqual([undefined, before, 'SELECT', null]);

    // A card's plain box (no tower named anywhere).
    unmount();
    localStorage.clear();
    renderPage([tower('kori', 'Kori Blade')]);
    fireEvent.change(boxOf('Kori Blade'), { target: { value: ' Wind  Tower ' } });
    await awayAndBack(boxOf('Kori Blade'), false);
    expect([towerOf('Kori Blade'), boxOf('Kori Blade').tagName]).toEqual(['Wind Tower', 'SELECT']);

    // Add card's box: finished there too, so its re-spell runs and the form keeps the tower.
    act(() => update((d) => void (d.cards.find((c) => c.id === 'kori')!.sourceNote = 'lin kuei tower')));
    const form = towerForm();
    pickNewTower(form.getByLabelText('Tower'));
    fireEvent.change(form.getByPlaceholderText('Tower name'), { target: { value: 'Lin Kuei Tower' } });
    await awayAndBack(form.getByPlaceholderText('Tower name'), false);
    expect([towerOf('Kori Blade'), (form.getByLabelText('Tower') as HTMLSelectElement).value]).toEqual(['Lin Kuei Tower', 'Lin Kuei Tower']);
  });

  // Generated on 2026-10-25 (/ship coverage audit, Tower dropdown)
  // Value: protects=an Enter that confirms an input-method word in a card's Tower box (isComposing, or Safari's keyCode
  // 229 after the composition ends) neither finishes the name nor re-spells other cards; fails_when=the composition
  // guard is dropped, so a tower is cut short mid-word and other cards re-spelled to it; why_new=review (Red Team) and
  // coverage audit G1: no test sent a composing Enter; seam=keyDown events carry isComposing or keyCode;
  // no_claim=a real input method's event order
  it('ignores an Enter that confirms an input-method word in a Tower box', () => {
    renderPage([tower('kori', 'Kori Blade', 'Lin Kuei Tower'), tower('fan', 'Frost Fan', 'lin kuei tower')]);
    pickNewTower(boxOf('Kori Blade'));
    fireEvent.change(boxOf('Kori Blade'), { target: { value: 'Lin Kuei Tower' } });
    fireEvent.keyDown(boxOf('Kori Blade'), { key: 'Enter', isComposing: true });
    fireEvent.keyDown(boxOf('Kori Blade'), { key: 'Enter', keyCode: 229 });
    expect([boxOf('Kori Blade').tagName, towerOf('Frost Fan'), lastUndo]).toEqual(['INPUT', 'lin kuei tower', null]);
    fireEvent.keyDown(boxOf('Kori Blade'), { key: 'Enter' });
    expect([boxOf('Kori Blade').tagName, towerOf('Frost Fan')]).toEqual(['SELECT', 'Lin Kuei Tower']);
  });

  // Generated on 2026-10-25 (/ship coverage audit, Tower dropdown)
  // Value: protects=in Add card a composing Enter adds nothing, and a real Enter adds the card with the typed tower
  // saved tidied (' Wind  Tower ' as 'Wind Tower'); fails_when=the composition guard is dropped, so a card is added
  // mid-word, or Add only trims the draft, so the card gets a double-spaced look-alike tower; why_new=coverage audit
  // G1 and G2: Add's Enter tests typed single-spaced names; seam=keyDown events carry keyCode; no_claim=a real input
  // method's event order
  it("adds nothing on a composing Enter in Add card's Tower box, and saves the typed tower tidied", () => {
    renderPage([tower('kori', 'Kori Blade', 'Lin Kuei Tower')]);
    const form = towerForm();
    fireEvent.change(form.getByPlaceholderText(/^e\.g\. Sub-Zero/), { target: { value: 'Ice Fan' } });
    pickNewTower(form.getByLabelText('Tower'));
    fireEvent.change(form.getByPlaceholderText('Tower name'), { target: { value: ' Wind  Tower ' } });
    fireEvent.keyDown(form.getByPlaceholderText('Tower name'), { key: 'Enter', keyCode: 229 });
    const cards = () => JSON.parse(localStorage.getItem('mkmax:v1')!).cards as { name: string; sourceNote?: string }[];
    expect(cards().map((c) => c.name)).toEqual(['Kori Blade']);
    fireEvent.keyDown(form.getByPlaceholderText('Tower name'), { key: 'Enter' });
    expect(cards().map((c) => `${c.name}=${c.sourceNote}`)).toEqual(['Kori Blade=Lin Kuei Tower', 'Ice Fan=Wind Tower']);
  });

  // Generated on 2026-10-25 (/ship coverage audit, Tower dropdown)
  // Value: protects=a name that differs from the other cards' spelling only in spaces shows no hint (finishing it
  // changes nothing on them), and a double-spaced name finished as the app is hidden becomes, tidied, what the box goes
  // on from, so a later re-spell's Undo puts the card back to it; fails_when=the hint counts untidied text, promising
  // changes that never happen, or the hide's read-back compares untidied text, so the box thinks the save failed and
  // the Undo puts back the tower from before the app was hidden; why_new=coverage audit G3 and G4: the tests typed only
  // end spaces or single-spaced names; seam=document.visibilityState mocked; no_claim=a real phone hiding
  it('counts no hint for spaces alone, and goes on from a double-spaced name saved on hiding, tidied', () => {
    renderPage([tower('kori', 'Kori Blade', 'Lin Kuei Tower'), tower('fan', 'Frost Fan', 'Lin Kuei Tower')]);
    pickNewTower(boxOf('Kori Blade'));
    fireEvent.change(boxOf('Kori Blade'), { target: { value: 'Lin  Kuei Tower' } });
    expect(screen.queryByText(/when you finish$/)).toBeNull();
    fireEvent.change(boxOf('Kori Blade'), { target: { value: 'Wind  Tower' } });
    appShows('hidden');
    appShows('visible');
    expect(towerOf('Kori Blade')).toBe('Wind Tower');
    fireEvent.change(boxOf('Kori Blade'), { target: { value: 'LIN KUEI TOWER' } });
    fireEvent.blur(boxOf('Kori Blade'));
    expect([towerOf('Frost Fan'), lastUndo?.label]).toEqual(['LIN KUEI TOWER', 'Fixed the spelling on 1 other card: LIN KUEI TOWER']);
    act(() => undo());
    expect([towerOf('Kori Blade'), towerOf('Frost Fan')]).toEqual(['Wind Tower', 'Lin Kuei Tower']);
  });

  // Generated on 2026-10-23 (/ship review, Codex design, Tower dropdown)
  // Value: protects=while a tower name is typed in a card's box or Add card's, the box says under it how many other
  // cards finishing it will re-spell, counting only cards spelled another way, and says nothing for a new tower or once
  // the box is left; fails_when=the re-spell changes untouched cards with no word beforehand, or the hint counts cards
  // already spelled that way; why_new=review (Codex design); seam=none;
  // no_claim=how the hint looks on a phone
  it('says under a typed tower name how many other cards finishing it re-spells', () => {
    renderPage([tower('kori', 'Kori Blade', 'Lin Kuei Tower'), tower('fan', 'Frost Fan', 'lin kuei tower'), tower('jade', 'Jade Fan', 'LIN KUEI TOWER')]);
    const hint = () => screen.queryByText(/other cards? when you finish$/)?.textContent ?? null;
    pickNewTower(boxOf('Kori Blade'));
    fireEvent.change(boxOf('Kori Blade'), { target: { value: 'Lin Kuei tower ' } });
    expect([hint(), boxOf('Kori Blade').getAttribute('aria-describedby') === screen.getByText(/when you finish$/).id]).toEqual(['Fixes the spelling on 2 other cards when you finish', true]);
    fireEvent.change(boxOf('Kori Blade'), { target: { value: 'Wind Tower' } });
    expect([hint(), boxOf('Kori Blade').hasAttribute('aria-describedby')]).toEqual([null, false]);
    fireEvent.blur(boxOf('Kori Blade'));

    const form = towerForm();
    pickNewTower(form.getByLabelText('Tower'));
    fireEvent.change(form.getByPlaceholderText('Tower name'), { target: { value: 'lin kuei tower' } });
    // In Add card it's a note under the form, outside the Tower field, so the box being typed in never moves; it's
    // still linked to the box.
    const note = screen.getByText(/when you finish$/);
    expect([hint(), note.closest('label'), form.getByPlaceholderText('Tower name').getAttribute('aria-describedby') === note.id]).toEqual(['Tower: fixes the spelling on 1 other card when you finish', null, true]);
    fireEvent.blur(form.getByPlaceholderText('Tower name'));
    expect([hint(), towerOf('Jade Fan')]).toEqual([null, 'lin kuei tower']);
  });

  // Generated on 2026-10-23 (/ship review, state matrix, Tower dropdown)
  // Value: protects=Undo of a re-spell made from Add card's box, with no Add after it, puts the other cards' spelling
  // back and adds nothing, while the form keeps the tower, shown as the list now spells it; fails_when=the re-spell's
  // Undo also clears the form or adds the card, or leaves the cards re-spelled; why_new=review (state machines): only an
  // Add after the re-spell was undone; seam=none; no_claim=none beyond protects
  it("undoes Add card's re-spell alone, keeping the tower in the form", () => {
    renderPage([tower('kori', 'Kori Blade', 'lin kuei tower')]);
    const form = towerForm();
    pickNewTower(form.getByLabelText('Tower'));
    fireEvent.change(form.getByPlaceholderText('Tower name'), { target: { value: 'Lin Kuei Tower' } });
    fireEvent.blur(form.getByPlaceholderText('Tower name'));
    expect([towerOf('Kori Blade'), lastUndo?.label]).toEqual(['Lin Kuei Tower', 'Fixed the spelling on 1 other card: Lin Kuei Tower']);
    act(() => undo());
    const saved = JSON.parse(localStorage.getItem('mkmax:v1')!).cards as unknown[];
    expect([towerOf('Kori Blade'), saved.length, (form.getByLabelText('Tower') as HTMLSelectElement).value, lastUndo]).toEqual(['lin kuei tower', 1, 'lin kuei tower', null]);
  });

  // Generated on 2026-10-22 (/ship review, state matrix, Tower dropdown)
  // Value: protects=hiding the app with a card's box open saves a new name trimmed with no Undo, keeps the tower when the
  // box is empty, and keeps a tower a sync brought in (re-spelling nothing), each time leaving the box open, and leaving
  // it afterwards changes nothing more; fails_when=hiding offers an Undo for a new name, clears the tower, overwrites the
  // synced tower or re-spells others, or closes the box; why_new=review (state machines); seam=document.visibilityState
  // mocked, a sync made with the store's update; no_claim=a phone closing the app
  it("finishes a card's box when the app is hidden, in each case, and keeps it open", () => {
    renderPage([tower('kori', 'Kori Blade', 'Lin Kuei Tower'), tower('kunai', 'Ryu Kunai', 'Shirai Ryu Tower')]);
    pickNewTower(boxOf('Kori Blade'));
    fireEvent.change(boxOf('Kori Blade'), { target: { value: ' Wind Tower ' } });
    appShows('hidden');
    expect([towerOf('Kori Blade'), lastUndo, (boxOf('Kori Blade') as HTMLInputElement).value]).toEqual(['Wind Tower', null, ' Wind Tower ']);
    appShows('visible');
    fireEvent.blur(boxOf('Kori Blade'));
    expect([towerOf('Kori Blade'), lastUndo, boxOf('Kori Blade').tagName]).toEqual(['Wind Tower', null, 'SELECT']);

    emptiedBox(boxOf('Ryu Kunai'), () => boxOf('Ryu Kunai'));
    appShows('hidden');
    expect([towerOf('Ryu Kunai'), lastUndo, boxOf('Ryu Kunai').tagName]).toEqual(['Shirai Ryu Tower', null, 'INPUT']);
    appShows('visible');
    fireEvent.blur(boxOf('Ryu Kunai'));
    expect([towerOf('Ryu Kunai'), boxOf('Ryu Kunai').tagName]).toEqual(['Shirai Ryu Tower', 'SELECT']);

    pickNewTower(boxOf('Ryu Kunai'));
    fireEvent.change(boxOf('Ryu Kunai'), { target: { value: 'wind tower' } });
    act(() => update((d) => void (d.cards.find((c) => c.id === 'kunai')!.sourceNote = 'Thunder Tower')));
    appShows('hidden');
    expect([towerOf('Ryu Kunai'), towerOf('Kori Blade'), lastUndo, boxOf('Ryu Kunai').tagName]).toEqual(['Thunder Tower', 'Wind Tower', null, 'INPUT']);
    appShows('visible');
    fireEvent.blur(boxOf('Ryu Kunai'));
    expect([towerOf('Ryu Kunai'), towerOf('Kori Blade'), lastUndo]).toEqual(['Thunder Tower', 'Wind Tower', null]);
  });

  // Generated on 2026-10-22 (/ship review, state matrix, Tower dropdown)
  // Value: protects=hiding the app with Add card's box open re-spells the cards naming a new spelling (with Undo), keeps
  // a new name for Add with no Undo of its own (each Add is named in the re-spell's Undo while it shows), and puts an
  // emptied box back to the tower picked before, each time leaving the box open; fails_when=hiding skips the re-spell or
  // its Undo, offers an Undo for a new name, loses the tower Add saves, or closes the box; why_new=review (state
  // machines); seam=document.visibilityState mocked; no_claim=a phone closing the app
  it("finishes Add card's box when the app is hidden, in each case, and keeps it open", () => {
    renderPage([tower('kori', 'Kori Blade', 'lin kuei tower')]);
    const form = towerForm();
    const name = form.getByPlaceholderText('e.g. Sub-Zero, Klassic (name, variant)');
    const box = () => form.getByPlaceholderText('Tower name');
    pickNewTower(form.getByLabelText('Tower'));
    fireEvent.change(box(), { target: { value: 'Lin Kuei Tower' } });
    appShows('hidden');
    expect([towerOf('Kori Blade'), lastUndo?.label, form.getByLabelText('Tower').tagName]).toEqual(['Lin Kuei Tower', 'Fixed the spelling on 1 other card: Lin Kuei Tower', 'INPUT']);
    appShows('visible');
    fireEvent.change(name, { target: { value: 'Ice Fan' } });
    fireEvent.click(form.getByRole('button', { name: 'Add' }));
    fireEvent.blur(box());
    expect(towerOf('Ice Fan')).toBe('Lin Kuei Tower');

    const respell = lastUndo;
    pickNewTower(form.getByLabelText('Tower'));
    fireEvent.change(box(), { target: { value: ' Wind Tower ' } });
    appShows('hidden');
    expect([lastUndo === respell, form.getByLabelText('Tower').tagName]).toEqual([true, 'INPUT']);
    appShows('visible');
    fireEvent.change(name, { target: { value: 'Wrath Hammer' } });
    fireEvent.click(form.getByRole('button', { name: 'Add' }));
    fireEvent.blur(box());
    expect(towerOf('Wrath Hammer')).toBe('Wind Tower');
    // Each Add while the re-spell's Undo shows is named in it, as that Undo takes it out too.
    expect(lastUndo?.label).toBe('Added Wrath Hammer · Added Ice Fan · Fixed the spelling on 1 other card: Lin Kuei Tower');
    const joined = lastUndo;

    emptiedBox(form.getByLabelText('Tower'), box);
    appShows('hidden');
    expect([lastUndo === joined, form.getByLabelText('Tower').tagName]).toEqual([true, 'INPUT']);
    appShows('visible');
    fireEvent.blur(box());
    expect((form.getByLabelText('Tower') as HTMLSelectElement).value).toBe('Wind Tower');
  });

  // Generated on 2026-10-22 (/ship review, state matrix, Tower dropdown)
  // Value: protects=in Add card a tower stepped to with the keys is taken at once, so Enter on the list adds the card
  // with it and leaving the list keeps it for Add, and an emptied new-tower box left goes back to the tower picked before;
  // fails_when=Enter adds with the tower before the step, leaving drops the step, or the emptied box clears the tower;
  // why_new=review (state machines); seam=keyDown, change and keyUp sent in a closed list's order; no_claim=none beyond
  // protects
  it("adds or keeps Add card's tower stepped to with the keys, and puts back an emptied box's tower", () => {
    renderPage([tower('kori', 'Kori Blade', 'Lin Kuei Tower'), tower('kunai', 'Ryu Kunai', 'Shirai Ryu Tower')]);
    const form = towerForm();
    const name = form.getByPlaceholderText('e.g. Sub-Zero, Klassic (name, variant)');
    const count = () => JSON.parse(localStorage.getItem('mkmax:v1')!).cards.length;
    fireEvent.change(name, { target: { value: 'Ice Fan' } });
    step(form.getByLabelText('Tower'), 'Shirai Ryu Tower');
    fireEvent.keyDown(form.getByLabelText('Tower'), { key: 'Enter' });
    expect([towerOf('Ice Fan'), lastUndo]).toEqual(['Shirai Ryu Tower', null]);

    fireEvent.change(name, { target: { value: 'Frost Fan' } });
    step(form.getByLabelText('Tower'), 'Lin Kuei Tower');
    fireEvent.blur(form.getByLabelText('Tower'));
    expect([(form.getByLabelText('Tower') as HTMLSelectElement).value, count()]).toEqual(['Lin Kuei Tower', 3]);
    fireEvent.click(form.getByRole('button', { name: 'Add' }));
    expect(towerOf('Frost Fan')).toBe('Lin Kuei Tower');

    emptiedBox(form.getByLabelText('Tower'), () => form.getByPlaceholderText('Tower name'));
    fireEvent.blur(form.getByPlaceholderText('Tower name'));
    expect([(form.getByLabelText('Tower') as HTMLSelectElement).value, lastUndo]).toEqual(['Lin Kuei Tower', null]);
    fireEvent.change(name, { target: { value: 'Jade Fan' } });
    fireEvent.click(form.getByRole('button', { name: 'Add' }));
    expect(towerOf('Jade Fan')).toBe('Lin Kuei Tower');
  });

  // Generated on 2026-10-22 (/ship review, Red Team, Tower dropdown)
  // Value: protects=a Tower name finished as the app is hidden is saved to storage before the hide event returns, with
  // the other cards re-spelled, so a phone closing the app right then keeps it; fails_when=the finish waits for a later
  // render and effect to be saved, which a closed app never runs; why_new=review (Red Team); seam=document.visibilityState
  // mocked, the hide event sent outside act so nothing flushes it for the test; no_claim=a real phone freezing the page
  it('saves a tower name finished on hiding the app before the hide event returns', () => {
    renderPage([tower('kori', 'Kori Blade', 'lin kuei tower'), tower('fan', 'Frost Fan', 'lin kuei tower')]);
    pickNewTower(boxOf('Kori Blade'));
    fireEvent.change(boxOf('Kori Blade'), { target: { value: 'Lin Kuei Tower ' } });
    vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
    document.dispatchEvent(new Event('visibilitychange'));
    expect([towerOf('Kori Blade'), towerOf('Frost Fan')]).toEqual(['Lin Kuei Tower', 'Lin Kuei Tower']);
  });

  // Generated on 2026-10-22 (/ship review, state matrix, Tower dropdown)
  // Value: protects=a box finished on hiding the app goes on from the name it saved: retyped after coming back and left,
  // its Undo puts every card back to that one spelling, and emptied it keeps that name; fails_when=the box keeps the tower
  // it opened on, so Undo puts the typed card back to the old spelling and the other cards to the new one; why_new=review
  // (state machines); seam=document.visibilityState mocked; no_claim=a phone closing the app
  it('goes on from the name saved on hiding, so a later Undo leaves one spelling', () => {
    renderPage([tower('kori', 'Kori Blade', 'lin kuei tower'), tower('fan', 'Frost Fan', 'lin kuei tower')]);
    pickNewTower(boxOf('Kori Blade'));
    // Extended on 2026-10-22 (/ship test coverage, Tower dropdown): typed with an end space, so the card shows the name
    // untrimmed until the hide saves it trimmed. Value: protects=whether the hide's save went through is judged from the
    // tower saved, not the one before; fails_when=the card's tower is read before the hide's save renders (an end space
    // then looks refused), so Undo puts the typed card back to the old spelling; why_new=every other hide case types
    // no end spaces or has no Undo or emptying after it; seam=none; no_claim=a phone closing the app
    fireEvent.change(boxOf('Kori Blade'), { target: { value: 'Lin Kuei Tower ' } });
    appShows('hidden');
    appShows('visible');
    fireEvent.change(boxOf('Kori Blade'), { target: { value: 'LIN KUEI TOWER' } });
    fireEvent.blur(boxOf('Kori Blade'));
    expect([towerOf('Kori Blade'), towerOf('Frost Fan')]).toEqual(['LIN KUEI TOWER', 'LIN KUEI TOWER']);
    act(() => undo());
    expect([towerOf('Kori Blade'), towerOf('Frost Fan')]).toEqual(['Lin Kuei Tower', 'Lin Kuei Tower']);

    pickNewTower(boxOf('Kori Blade'));
    fireEvent.change(boxOf('Kori Blade'), { target: { value: 'Thunder Tower' } });
    appShows('hidden');
    appShows('visible');
    fireEvent.change(boxOf('Kori Blade'), { target: { value: '' } });
    fireEvent.blur(boxOf('Kori Blade'));
    expect(towerOf('Kori Blade')).toBe('Thunder Tower');
  });

  // Generated on 2026-10-22 (/ship review, Red Team, Tower dropdown)
  // Value: protects=a tower stepped to with the keys on a card's list is saved, with Undo, when the app is hidden (a tab
  // closed or reloaded gives no blur), before the hide event returns, while a held Add a tower or fix its spelling… opens nothing;
  // fails_when=only leaving the list or Enter saves a step, so closing the tab loses the tower the list showed;
  // why_new=review (Red Team); seam=keyDown, change and keyUp in a closed list's order, document.visibilityState mocked,
  // the hide sent outside act; no_claim=a real browser closing the tab
  it('saves a tower held by the keys when the app is hidden', () => {
    renderPage([tower('kori', 'Kori Blade', 'Lin Kuei Tower'), tower('kunai', 'Ryu Kunai', 'Shirai Ryu Tower')]);
    step(boxOf('Kori Blade'), 'Shirai Ryu Tower');
    vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
    document.dispatchEvent(new Event('visibilitychange'));
    expect([towerOf('Kori Blade'), lastUndo?.label]).toEqual(['Shirai Ryu Tower', 'Kori Blade: tower set to Shirai Ryu Tower']);
    appShows('visible');

    step(boxOf('Ryu Kunai'), newTowerValue(boxOf('Ryu Kunai')));
    appShows('hidden');
    expect([towerOf('Ryu Kunai'), boxOf('Ryu Kunai').tagName]).toEqual(['Shirai Ryu Tower', 'SELECT']);
    appShows('visible');
    fireEvent.blur(boxOf('Ryu Kunai'));

    // No tower is a held step too (an empty value), so hiding takes the tower off.
    step(boxOf('Ryu Kunai'), '');
    vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
    document.dispatchEvent(new Event('visibilitychange'));
    expect([towerOf('Ryu Kunai'), lastUndo?.label]).toEqual([undefined, 'Ryu Kunai: tower removed']);
  });

  // Generated on 2026-10-22 (/ship review, Red Team, Tower dropdown)
  // Value: protects=a box that opened on no tower (the plain box, in Add card or on a card) still leaves none when it's
  // emptied after the app was hidden and shown again, and a card's new-tower box left with a new name saves it trimmed
  // with no Undo; fails_when=hiding makes the saved name the box's starting point even with no tower to start from, so
  // emptying writes it back and Add saves a tower the box no longer shows; why_new=review (Red Team, state machines);
  // seam=document.visibilityState mocked; no_claim=a phone closing the app
  it('empties a box that opened on no tower after hiding the app, and saves a new name left in a box trimmed', () => {
    renderPage([tower('kori', 'Kori Blade')]);
    const form = towerForm();
    fireEvent.change(form.getByLabelText('Tower'), { target: { value: 'Wind Tower' } });
    appShows('hidden');
    appShows('visible');
    fireEvent.change(form.getByLabelText('Tower'), { target: { value: '' } });
    fireEvent.change(form.getByPlaceholderText('e.g. Sub-Zero, Klassic (name, variant)'), { target: { value: 'Ice Fan' } });
    fireEvent.keyDown(form.getByLabelText('Tower'), { key: 'Enter' });
    expect([towerOf('Kori Blade'), towerOf('Ice Fan'), JSON.parse(localStorage.getItem('mkmax:v1')!).cards.length]).toEqual([undefined, undefined, 2]);

    fireEvent.change(boxOf('Kori Blade'), { target: { value: 'Wind Tower' } });
    appShows('hidden');
    appShows('visible');
    fireEvent.change(boxOf('Kori Blade'), { target: { value: '' } });
    fireEvent.blur(boxOf('Kori Blade'));
    expect(towerOf('Kori Blade')).toBeUndefined();

    fireEvent.change(boxOf('Kori Blade'), { target: { value: 'Lin Kuei Tower' } });
    fireEvent.blur(boxOf('Kori Blade'));
    pickNewTower(boxOf('Kori Blade'));
    fireEvent.change(boxOf('Kori Blade'), { target: { value: ' Thunder Tower ' } });
    fireEvent.blur(boxOf('Kori Blade'));
    expect([towerOf('Kori Blade'), lastUndo, boxOf('Kori Blade').tagName]).toEqual(['Thunder Tower', null, 'SELECT']);
  });

  // Generated on 2026-10-22 (/ship review, state matrix, Tower dropdown)
  // Value: protects=hiding the app after a sync changed a card mid-name keeps the synced tower and leaves the box going
  // back to the tower it opened on, so a name the hide never saved isn't written back later; fails_when=the box takes the
  // refused name as its starting point and emptying it after more typing puts that name on the card; why_new=review
  // (state machines); seam=document.visibilityState mocked, a sync made with the store's update; no_claim=a real sync
  it("doesn't go on from a name the hide couldn't save over a tower a sync brought in", () => {
    renderPage([tower('kori', 'Kori Blade', 'Wind Tower'), tower('kunai', 'Ryu Kunai', 'Shirai Ryu Tower')]);
    pickNewTower(boxOf('Ryu Kunai'));
    fireEvent.change(boxOf('Ryu Kunai'), { target: { value: 'Fire Tower' } });
    act(() => update((d) => void (d.cards.find((c) => c.id === 'kunai')!.sourceNote = 'Thunder Tower')));
    appShows('hidden');
    expect(towerOf('Ryu Kunai')).toBe('Thunder Tower');
    appShows('visible');
    fireEvent.change(boxOf('Ryu Kunai'), { target: { value: 'X' } });
    fireEvent.change(boxOf('Ryu Kunai'), { target: { value: '' } });
    fireEvent.blur(boxOf('Ryu Kunai'));
    expect(towerOf('Ryu Kunai')).toBe('Shirai Ryu Tower');
  });

  // Generated on 2026-10-22 (/ship review, testing, Tower dropdown)
  // Value: protects=a Tower box finished with the name the card already has saves nothing, whether it's left or the app
  // is hidden: no new stamp (so this device's copy doesn't look newest to a sync) and no Undo; fails_when=setTower saves a
  // finish that changes nothing; why_new=review (testing): every finish test changes the tower; seam=none; no_claim=a
  // real sync push
  it('saves nothing when a Tower box is finished with the tower the card already has', () => {
    renderPage([tower('kori', 'Kori Blade', 'Lin Kuei Tower'), tower('kunai', 'Ryu Kunai', 'Shirai Ryu Tower')]);
    const stamp = () => JSON.parse(localStorage.getItem('mkmax:v1')!).updatedAt;
    const before = stamp();
    pickNewTower(boxOf('Kori Blade'));
    fireEvent.change(boxOf('Kori Blade'), { target: { value: 'Lin Kuei Tower' } });
    fireEvent.blur(boxOf('Kori Blade'));
    pickNewTower(boxOf('Kori Blade'));
    fireEvent.change(boxOf('Kori Blade'), { target: { value: 'Lin Kuei Tower' } });
    appShows('hidden');
    expect([stamp(), towerOf('Kori Blade'), lastUndo]).toEqual([before, 'Lin Kuei Tower', null]);
  });

  // Generated on 2026-10-22 (/ship review, state machines, Tower dropdown)
  // Value: protects=a card whose tower is only spaces (an older build's) shows no tower, and its new-tower box goes back to
  // none when emptied, also after the app was hidden and shown again; fails_when=the box treats the spaces as a tower it
  // opened on, so after a hide emptying it keeps the typed name; why_new=review (state machines); seam=document.
  // visibilityState mocked; no_claim=a phone closing the app
  it('empties a box opened on a tower of only spaces back to no tower, also after hiding the app', () => {
    renderPage([tower('kori', 'Kori Blade', '  '), tower('kunai', 'Ryu Kunai', 'Lin Kuei Tower')]);
    pickNewTower(boxOf('Kori Blade'));
    fireEvent.change(boxOf('Kori Blade'), { target: { value: 'Wind Tower' } });
    appShows('hidden');
    appShows('visible');
    fireEvent.change(boxOf('Kori Blade'), { target: { value: '' } });
    fireEvent.blur(boxOf('Kori Blade'));
    expect(towerOf('Kori Blade')).toBeUndefined();
  });

  // Generated on 2026-10-22 (/ship adversarial, Tower dropdown)
  // Value: protects=when a card's Tower list turns into the plain box while it has focus (No tower picked from the keys on
  // the last tower named), or the plain box into the list (a sync names the first tower), the control that replaces it
  // keeps keyboard focus; fails_when=the swap drops focus to the page; why_new=review (adversarial, accessibility);
  // seam=keyDown, change and keyUp in a closed list's order, a sync made with the store's update; no_claim=a screen reader
  it('keeps keyboard focus when the Tower list and the plain box replace each other', () => {
    renderPage([tower('kori', 'Kori Blade', 'Lin Kuei Tower')]);
    boxOf('Kori Blade').focus();
    step(boxOf('Kori Blade'), '');
    fireEvent.keyDown(boxOf('Kori Blade'), { key: 'Enter' });
    expect([towerOf('Kori Blade'), boxOf('Kori Blade').tagName, document.activeElement === boxOf('Kori Blade')]).toEqual([undefined, 'INPUT', true]);

    act(() => update((d) => void (d.cards[0].sourceNote = 'Wind Tower')));
    expect([boxOf('Kori Blade').tagName, document.activeElement === boxOf('Kori Blade')]).toEqual(['SELECT', true]);

    // Extended on 2026-10-22 (/ship review, Red Team): a tap or click never carries focus over, so a phone doesn't open
    // its keyboard on the plain box; fails_when=any focus, not just the keyboard's, moves to the box that replaces the list.
    fireEvent.pointerDown(boxOf('Kori Blade'));
    fireEvent.change(boxOf('Kori Blade'), { target: { value: '' } });
    expect([towerOf('Kori Blade'), boxOf('Kori Blade').tagName, document.activeElement === boxOf('Kori Blade')]).toEqual([undefined, 'INPUT', false]);
  });

  // Generated on 2026-10-23 (/ship review, state machines, Tower dropdown)
  // Value: protects=a keyboard user who has only Tabbed onto a card's Tower box keeps focus when a sync turns it into the
  // list, while a box focused by a tap doesn't take focus that way; fails_when=only a key pressed on the control counts as
  // the keyboard's, so Tab alone loses focus on a sync, or a tap counts too; why_new=review (state machines); seam=a sync
  // made with the store's update, focus() standing in for Tab; no_claim=a real Tab key
  it('keeps focus on a sync swap after Tab alone, but not after a tap', () => {
    renderPage([tower('kori', 'Kori Blade'), tower('kunai', 'Ryu Kunai')]);
    // Tab is pressed on whatever had focus before, then focus lands on the box.
    fireEvent.keyDown(document.body, { key: 'Tab' });
    boxOf('Kori Blade').focus();
    act(() => update((d) => void (d.cards[1].sourceNote = 'Wind Tower')));
    expect([boxOf('Kori Blade').tagName, document.activeElement === boxOf('Kori Blade')]).toEqual(['SELECT', true]);

    act(() => update((d) => void (d.cards[1].sourceNote = undefined)));
    expect([boxOf('Kori Blade').tagName, document.activeElement === boxOf('Kori Blade')]).toEqual(['INPUT', true]);
    boxOf('Kori Blade').blur();
    fireEvent.pointerDown(boxOf('Kori Blade'));
    boxOf('Kori Blade').focus();
    act(() => update((d) => void (d.cards[1].sourceNote = 'Wind Tower')));
    expect([boxOf('Kori Blade').tagName, document.activeElement === boxOf('Kori Blade')]).toEqual(['SELECT', false]);
  });

  // Generated on 2026-10-23 (/ship review, state machines and Red Team, Tower dropdown)
  // Value: protects=whether focus carries over goes by how the user last acted on the page: keys after a click on the
  // focused list carry it, while a tap on Add card's label, or focus coming back with the app after a tap, doesn't;
  // fails_when=only events on the control count, so a click before the keys, a label tap or the app's return read
  // wrongly; why_new=review (state machines, Red Team); seam=a sync made with the store's update, focus()/blur() standing
  // in for the browser; no_claim=a real phone browser
  it('carries focus by how the user last acted on the page: keys, not a label tap or the app coming back', () => {
    renderPage([tower('kori', 'Kori Blade', 'Lin Kuei Tower')]);
    fireEvent.pointerDown(boxOf('Kori Blade'));
    boxOf('Kori Blade').focus();
    fireEvent.pointerDown(boxOf('Kori Blade'));
    step(boxOf('Kori Blade'), '');
    fireEvent.keyDown(boxOf('Kori Blade'), { key: 'Enter' });
    expect([boxOf('Kori Blade').tagName, document.activeElement === boxOf('Kori Blade')]).toEqual(['INPUT', true]);
    act(() => update((d) => void (d.cards[0].sourceNote = 'Lin Kuei Tower')));
    expect([boxOf('Kori Blade').tagName, document.activeElement === boxOf('Kori Blade')]).toEqual(['SELECT', true]);

    // After a tap, focus coming back (as with the app) is still a tap's.
    boxOf('Kori Blade').blur();
    fireEvent.pointerDown(boxOf('Kori Blade'));
    boxOf('Kori Blade').focus();
    boxOf('Kori Blade').blur();
    boxOf('Kori Blade').focus();
    act(() => update((d) => void (d.cards[0].sourceNote = undefined)));
    expect([boxOf('Kori Blade').tagName, document.activeElement === boxOf('Kori Blade')]).toEqual(['INPUT', false]);

    // A tap on Add card's label focuses its Tower list without touching the list itself.
    act(() => update((d) => void (d.cards[0].sourceNote = 'Lin Kuei Tower')));
    const form = towerForm();
    fireEvent.pointerDown(form.getByText('Tower', { selector: 'span' }));
    form.getByLabelText('Tower').focus();
    act(() => update((d) => void (d.cards[0].sourceNote = undefined)));
    expect([form.getByLabelText('Tower').tagName, document.activeElement === form.getByLabelText('Tower')]).toEqual(['INPUT', false]);
  });

  // Generated on 2026-10-23 (/ship review, state machines and browser QA, Tower dropdown)
  // Value: protects=after a tap turns a card's Tower list into its box, typing in another box (Add card's Name) stays
  // there and never writes the card's tower; fails_when=the Tower control still counts itself focused after the swap, so
  // a key elsewhere and the render it causes pull focus into the box and save the next keys as the tower; why_new=review
  // and QA (headless Chromium: "Sub" left Name "S" and the tower "ub"); seam=none; no_claim=a real phone keyboard
  it('keeps typing in another box after a tap turns a Tower list into its box', () => {
    renderPage([tower('kori', 'Kori Blade', 'Lin Kuei Tower')]);
    fireEvent.pointerDown(boxOf('Kori Blade'));
    boxOf('Kori Blade').focus();
    fireEvent.change(boxOf('Kori Blade'), { target: { value: '' } });
    expect([boxOf('Kori Blade').tagName, towerOf('Kori Blade')]).toEqual(['INPUT', undefined]);
    const name = towerForm().getByPlaceholderText('e.g. Sub-Zero, Klassic (name, variant)');
    fireEvent.pointerDown(name);
    name.focus();
    for (const text of ['S', 'Su', 'Sub']) {
      fireEvent.keyDown(document.activeElement!, { key: text.at(-1) });
      fireEvent.change(document.activeElement!, { target: { value: text } });
    }
    expect([document.activeElement === name, (name as HTMLInputElement).value, towerOf('Kori Blade')]).toEqual([true, 'Sub', undefined]);
  });

  // Generated on 2026-10-23 (/ship review, state machines, Tower dropdown)
  // Value: protects=a tower stepped to with the keys and still held is dropped once a sync takes it out of the list, so
  // leaving the list or hiding the app saves nothing the list doesn't show; fails_when=the held step outlives its option
  // and is saved, with an Undo, over what the card shows; why_new=review (state machines); seam=a sync made with the
  // store's update, document.visibilityState mocked; no_claim=a real sync
  it('drops a held step a sync takes out of the list', () => {
    renderPage([tower('kori', 'Kori Blade', 'Lin Kuei Tower'), tower('kunai', 'Ryu Kunai', 'Shirai Ryu Tower'), tower('fan', 'Frost Fan')]);
    step(boxOf('Kori Blade'), 'Shirai Ryu Tower');
    act(() => update((d) => void (d.cards.find((c) => c.id === 'kunai')!.source = 'krypt')));
    fireEvent.blur(boxOf('Kori Blade'));
    expect([towerOf('Kori Blade'), lastUndo]).toEqual(['Lin Kuei Tower', null]);

    act(() => update((d) => void (d.cards.find((c) => c.id === 'kunai')!.source = 'tower')));
    step(boxOf('Frost Fan'), 'Shirai Ryu Tower');
    act(() => update((d) => void (d.cards.find((c) => c.id === 'kunai')!.sourceNote = 'shirai ryu tower')));
    appShows('hidden');
    expect([towerOf('Frost Fan'), lastUndo]).toEqual([undefined, null]);
  });
});

describe('Cards: copies waiting on Ascension Kards', () => {
  let lastUndo: ReturnType<typeof useStore>['lastUndo'] = null;
  let update!: ReturnType<typeof useStore>['update'];
  let undoNow!: () => void;
  function renderWith(tweak: (s: ReturnType<typeof defaultState>) => void) {
    const s = defaultState();
    tweak(s);
    localStorage.setItem('mkmax:v1', JSON.stringify(s));
    render(
      <StoreProvider>
        <PlanProvider>
          <Grab
            onRender={(store) => {
              lastUndo = store.lastUndo;
              update = store.update;
              undoNow = () => store.undo(store.lastUndo!);
            }}
          />
          <CardsView sub="cards" onSub={() => {}} />
        </PlanProvider>
      </StoreProvider>,
    );
    return vi.spyOn(SyncLoop.prototype, 'nextStamp');
  }
  const saved = () => JSON.parse(localStorage.getItem('mkmax:v1')!);
  // A5 is stored as 16 (F10 is 11), with a Max of A5.
  const kenshi = { id: 'kenshi', name: 'Kenshi, Elder God', rarityId: 'gold', fusion: 15, guest: false, maxLevel: 16 };

  // Value: protects=a Gold card with its last copy waiting stays listed and says so, and Ascend raises it to its cap,
  // moving it to Maxed with an Undo; fails_when=the card is removed while its copy waits, or Ascend gets no Undo
  it('lists a card whose copies all wait, and Ascend maxes it with Undo', () => {
    renderWith((s) => void (s.cards = [{ ...kenshi, waiting: 1 }]));
    expect(screen.getByText('all copies waiting')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /^Use \d+ kard/ })).toBeNull();
    act(() => screen.getByRole('button', { name: 'Ascend to A5' }).click());
    expect([saved().cards, saved().maxed.map((m: { name: string }) => m.name)]).toEqual([[], ['Kenshi, Elder God']]);
    expect(lastUndo?.label).toBe('Ascended Kenshi, Elder God to A5 · Kenshi, Elder God is maxed and removed');
  });

  // Value: protects=the Waiting stepper counts copies within what the card can use, and a tap a sync has made out of date
  // saves nothing; fails_when=+ goes past the copies left to the cap, or a stale tap stamps the save
  it('steps the waiting count up to the copies left, and saves nothing for a tap a sync made out of date', () => {
    const stamps = renderWith((s) => void (s.cards = [{ ...kenshi, fusion: 14 }]));
    const more = screen.getByRole('button', { name: 'One more copy waiting' });
    act(() => more.click());
    act(() => more.click());
    expect([saved().cards[0].waiting, (more as HTMLButtonElement).disabled]).toEqual([2, true]);
    expect(screen.getByText('all copies waiting')).toBeTruthy();
    stamps.mockClear();
    const fewer = screen.getByRole('button', { name: 'One fewer copy waiting' });
    act(() => {
      update((d) => void (d.cards[0].waiting = 1));
      fewer.click();
    });
    expect([saved().cards[0].waiting, stamps.mock.calls.length]).toEqual([1, 1]);
  });

  // Value: protects=a Gold card entered at its cap while copies still waited comes back off the Maxed record with a
  // pasted waiting count; fails_when=Paste a list skips the line as already maxed
  it('brings a maxed Gold card back from a pasted line with a waiting count', () => {
    renderWith((s) => void (s.maxed = [{ name: 'Kenshi, Elder God', rarityId: 'gold' }]));
    const form = within(screen.getByRole('heading', { name: 'Add card' }).closest('section')!);
    fireEvent.click(form.getByRole('button', { name: 'Paste a list…' }));
    fireEvent.change(document.querySelector('textarea')!, { target: { value: 'Kenshi, Elder God - Gold - Stage I - A3 - waiting 2' } });
    act(() => form.getByRole('button', { name: 'Add 1' }).click());
    expect([saved().cards.map((c: { name: string; fusion: number; waiting?: number }) => [c.name, c.fusion, c.waiting]), saved().maxed]).toEqual([[['Kenshi, Elder God', 14, 2]], []]);
  });

  // Regression: /review of ascension-waiting — a "waiting 0" line brought a maxed card back, even as not owned
  // Found by /review on 2026-11-02 (adversarial, maintainability and testing reviews)
  // Value: protects=a waiting count of 0 doesn't take a card off the Maxed record; fails_when=bringsBack counts any
  // waiting part, so a roster pasted with a waiting column of 0s undoes every maxed Gold card
  it('skips a maxed card pasted with waiting 0', () => {
    renderWith((s) => void (s.maxed = [{ name: 'Kenshi, Elder God', rarityId: 'gold' }]));
    const form = within(screen.getByRole('heading', { name: 'Add card' }).closest('section')!);
    fireEvent.click(form.getByRole('button', { name: 'Paste a list…' }));
    fireEvent.change(document.querySelector('textarea')!, { target: { value: 'Kenshi, Elder God - Gold - waiting 0' } });
    expect(form.queryByRole('button', { name: /^Add 1/ })).toBeNull();
    expect(form.getByText(/skipping 1 already maxed/)).toBeTruthy();
    expect([saved().cards, saved().maxed]).toEqual([[], [{ name: 'Kenshi, Elder God', rarityId: 'gold' }]]);
  });

  // Regression: /ship review of ascension-waiting — a + that used a waiting copy had no Undo, and − didn't give it back
  // Found by /ship on 2026-11-02 (state machines and red team)
  // Value: protects=a level + that uses a waiting copy offers Ascend's Undo, which puts the copy back; fails_when=the tap
  // saves with no Undo label, so + then − loses a copy the user has
  it('offers Undo for a level + that uses a waiting copy, and the Undo puts the copy back', () => {
    renderWith((s) => void (s.cards = [{ ...kenshi, fusion: 11, waiting: 3 }]));
    act(() => screen.getByRole('button', { name: 'Raise level' }).click());
    expect([saved().cards[0].fusion, saved().cards[0].waiting, lastUndo?.label]).toEqual([12, 2, 'Ascended Kenshi, Elder God to A1']);
    act(() => lastUndo && undoNow());
    expect([saved().cards[0].fusion, saved().cards[0].waiting]).toEqual([11, 3]);
  });

  // Regression: /ship review of ascension-waiting — a pasted level reached by ascending kept the copies it used as waiting
  // Found by /ship on 2026-11-02 (red team)
  // Value: protects=a pasted level past F10 with no waiting part uses up that many waiting copies, and a pasted
  // "waiting 0" clears the count rather than saving 0; fails_when=Object.assign keeps the old count, counting copies twice
  it('takes ascended steps off the waiting count when a pasted line raises the level, and clears it for waiting 0', () => {
    renderWith((s) => void (s.cards = [{ ...kenshi, fusion: 11, waiting: 3 }, { ...kenshi, id: 'balanced', name: 'Kenshi, Balanced', fusion: 14, waiting: 2 }]));
    const form = within(screen.getByRole('heading', { name: 'Add card' }).closest('section')!);
    fireEvent.click(form.getByRole('button', { name: 'Paste a list…' }));
    fireEvent.change(document.querySelector('textarea')!, { target: { value: 'Kenshi, Elder God - Gold - A2\nKenshi, Balanced - Gold - waiting 0' } });
    act(() => form.getByRole('button', { name: /update 2/ }).click());
    const cards = saved().cards as { name: string; fusion: number; waiting?: number }[];
    expect(cards.map((c) => [c.name, c.fusion, 'waiting' in c ? c.waiting : 'none'])).toEqual([['Kenshi, Elder God', 13, 1], ['Kenshi, Balanced', 14, 'none']]);
  });

  // Regression: /ship fix-check of ascension-waiting — a pasted level with an unchanged waiting count lost copies
  // Found by /ship on 2026-11-02 (fix-check and adversarial review)
  // Value: protects=a pasted line giving a new level and the card's current waiting count keeps that count; fails_when=the
  // parser drops an unchanged count from the update, so the save takes the ascended steps off copies the user typed
  it('keeps a waiting count pasted with a new level, even when the count is unchanged', () => {
    renderWith((s) => void (s.cards = [{ ...kenshi, fusion: 11, waiting: 3 }]));
    const form = within(screen.getByRole('heading', { name: 'Add card' }).closest('section')!);
    fireEvent.click(form.getByRole('button', { name: 'Paste a list…' }));
    fireEvent.change(document.querySelector('textarea')!, { target: { value: 'Kenshi, Elder God - Gold - A2 - waiting 3' } });
    act(() => form.getByRole('button', { name: /update 1/ }).click());
    expect([saved().cards[0].fusion, saved().cards[0].waiting]).toEqual([13, 3]);
  });

  // Regression: /ship review of ascension-waiting (Codex) — a sync that added a waiting copy made + ascend with no Undo
  // Found by /ship on 2026-11-02
  // Value: protects=a level tap steps only from the level and waiting count the row showed; fails_when=the guard checks
  // the level alone, so + uses a copy a sync just added, under a label worked out from the old screen
  it('saves nothing for a level + after a sync changed the waiting count', () => {
    const stamps = renderWith((s) => void (s.cards = [{ ...kenshi, fusion: 11 }]));
    const raise = screen.getByRole('button', { name: 'Raise level' });
    stamps.mockClear();
    act(() => {
      update((d) => void (d.cards[0].waiting = 2));
      raise.click();
    });
    expect([saved().cards[0].fusion, saved().cards[0].waiting, stamps.mock.calls.length]).toEqual([11, 2, 1]);
  });

  // Value: protects=a Waiting tap offers Undo with the count it set; fails_when=the stepper saves with no Undo label
  it('offers Undo for a Waiting tap, naming the new count', () => {
    renderWith((s) => void (s.cards = [{ ...kenshi, fusion: 14 }]));
    act(() => screen.getByRole('button', { name: 'One more copy waiting' }).click());
    expect(lastUndo?.label).toBe('Kenshi, Elder God: 1 waiting on Ascension Kards');
  });

  /** The card's own block in the list: the nearest one holding its Delete button. */
  const rowOf = (name: string) => {
    let el: HTMLElement | null = screen.getByText(name);
    while (el && !within(el).queryByRole('button', { name: 'Delete' })) el = el.parentElement;
    return within(el!);
  };

  // Generated by /ship test coverage audit on 2026-11-02
  // Value: protects=a card with some copies waiting shows both what's left and the waiting count, and a card that can't
  // hold copies gets no Waiting stepper or Ascend; fails_when=the "N waiting" chip's condition goes, or the room>0 guard
  // does and every card shows a stepper; why_new=only a card with all copies waiting was drawn; seam=none;
  // no_claim=a Diamond or gear card (same guard, Gold below F10 stands in)
  it('shows copies still to collect beside the waiting count, and no Waiting controls on a card below F10', () => {
    // A2 is stored as 13, with a Max of A5 (16): 3 copies to go, 1 of them waiting.
    renderWith((s) => void (s.cards = [{ ...kenshi, fusion: 13, waiting: 1 }, { id: 'kano', name: 'Kano, Klassic', rarityId: 'gold', fusion: 10, guest: false }]));
    const ken = rowOf('Kenshi, Elder God');
    expect([ken.queryByText('2 to A5') != null, ken.queryByText('1 waiting') != null, ken.queryByText('all copies waiting')]).toEqual([true, true, null]);
    expect(ken.getByRole('button', { name: 'Ascend to A3' })).toBeTruthy();
    const kano = rowOf('Kano, Klassic');
    expect([kano.queryByRole('button', { name: 'One more copy waiting' }), kano.queryByRole('button', { name: /^Ascend/ }), kano.queryByText(/waiting/)]).toEqual([null, null, null]);
  });

  // Generated by /ship test coverage audit on 2026-11-02
  // Value: protects=Paste a list updates a listed card's waiting count, and a line a sync already matched saves nothing;
  // fails_when=the waiting patch is dropped, or the update check compares the raw value, so a 0 line over a count a sync
  // cleared saves "waiting: 0" with an Undo; why_new=parse is tested, not the Update tap; seam=a grabbed update stands in
  // for the sync; no_claim=a real sync between devices
  it('updates a listed card’s waiting count from a pasted line, and saves nothing for one a sync already matched', () => {
    const stamps = renderWith((s) => void (s.cards = [{ ...kenshi, fusion: 14 }]));
    const paste = (line: string) => {
      const form = within(screen.getByRole('heading', { name: 'Add card' }).closest('section')!);
      fireEvent.click(form.getByRole('button', { name: 'Paste a list…' }));
      fireEvent.change(document.querySelector('textarea')!, { target: { value: line } });
      return form.getByRole('button', { name: 'update 1' });
    };
    const first = paste('Kenshi, Elder God - Gold - waiting 2');
    act(() => first.click());
    expect([saved().cards.map((c: { waiting?: number }) => c.waiting), lastUndo?.label]).toEqual([[2], 'Updated 1']);
    const zero = paste('Kenshi, Elder God - Gold - waiting 0');
    stamps.mockClear();
    act(() => {
      update((d) => void delete d.cards[0].waiting);
      zero.click();
    });
    expect(['waiting' in saved().cards[0], stamps.mock.calls.length]).toEqual([false, 1]);
  });
});
