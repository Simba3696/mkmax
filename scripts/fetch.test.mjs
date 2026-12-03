import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { afterAll, describe, expect, it } from 'vitest';

const here = fileURLToPath(new URL('.', import.meta.url));
const dir = mkdtempSync(join(tmpdir(), 'mkmax-fetch-'));
afterAll(() => rmSync(dir, { recursive: true, force: true }));

// Starts both stand-ins for fetch below: a request counts as limited only when its signal came from
// AbortSignal.timeout, so a signal that never fires doesn't pass for a time limit.
const trackTimeouts = `const timed = new WeakSet();
const timeout = AbortSignal.timeout.bind(AbortSignal);
AbortSignal.timeout = (ms) => {
  const signal = timeout(ms);
  timed.add(signal);
  return signal;
};
const note = (url, opts) => process.stderr.write('REQUEST ' + JSON.stringify({ url: String(url), limited: timed.has(opts.signal) }) + '\\n');
`;

// Loaded before the script in place of the real fetch: it notes whether each request has a time limit, then fails
// the way an unreachable MK Mobile Base would, so nothing goes over the network.
const stub = join(dir, 'offline.mjs');
writeFileSync(
  stub,
  `${trackTimeouts}globalThis.fetch = async (url, opts = {}) => {
  note(url, opts);
  throw new Error('offline');
};
`,
);

/**
 * A copy of a download script, schedule.mjs and the app's name matching (src/names.ts, which the catalog script imports)
 * beside an empty public folder, so runs never write the repo's files.
 */
function scratchRepo(script) {
  const root = mkdtempSync(join(dir, 'repo-'));
  for (const folder of ['scripts', 'public', 'src']) mkdirSync(join(root, folder));
  for (const file of [script, 'schedule.mjs']) copyFileSync(join(here, file), join(root, 'scripts', file));
  copyFileSync(join(here, '..', 'src', 'names.ts'), join(root, 'src', 'names.ts'));
  return root;
}

/** The requests a run noted on stderr. */
const requestsOf = (stderr) =>
  stderr
    .split('\n')
    .filter((line) => line.startsWith('REQUEST '))
    .map((line) => JSON.parse(line.slice('REQUEST '.length)));

/**
 * Runs a copy of a download script offline, with the committed file it writes seeded into its public folder: its exit
 * code, the requests it made, and whether that file is untouched.
 */
function runOffline(script, output) {
  const root = scratchRepo(basename(script));
  const seeded = join(root, 'public', basename(output));
  copyFileSync(output, seeded);
  const before = readFileSync(seeded);
  const copy = join(root, 'scripts', basename(script));
  // PAGES_URL as the deploy sets it, so the deploy's own test run (which has it set) runs the same way.
  const result = spawnSync(process.execPath, ['--import', pathToFileURL(stub).href, copy], {
    encoding: 'utf8',
    timeout: 20_000,
    env: { ...process.env, PAGES_URL: 'https://live.test/mkmax', CATALOG_ACCEPT_DROP: '' },
  });
  return { status: result.status, requests: requestsOf(result.stderr), unchanged: readFileSync(seeded).equals(before) };
}

// Loaded in place of the real fetch when MK Mobile Base answers: every catalog category has two pages of one Gold card
// with art and an item count to match, the schedule has one pack and one current season, the live events.json has no
// past weeks, and the live catalog.json has as many cards of each kind as the download. Each request is noted as above.
// STUB_CHANGE makes the catalog answer the way a changed or failing API might: no page count, a page count of zero, a
// page count that never ends, no art, no rarity tags, page 1 whatever page is asked for, the same card twice, every
// card with a blank name or no slug, every Kameo titled just "Kameo", a fifth of 50 Gold cards a page with blank
// titles, a page count that shrinks between pages with no item count, art sent as an object or as http: links,
// a count one higher than the items sent, 5 Silver cards without art among 50 Gold ones a page, far
// fewer cards than the live copy, or pages slow enough that the download runs out of time (the stand-in moves the clock
// on a minute per request). Or the way a healthy one might: one card with a blank name or no slug, 50 Gold cards a page
// plus one new character without art or a rarity (or four, with or without slugs), or no item count, or thumbnails
// beside the full art (https on page 1, http on page 2, Kameos titled with the Kameo suffix). It can also take the
// live catalog.json away (404) or give it 3 more cards of each kind. For the Klash Tower data it answers the squad
// builder, ratings, character guides and wiki for the same cards, or fails one of them (no-squad, no-rating,
// articles-down, wiki-down), drops the characters or the gear slots from the squad builder (squad-characters-gone,
// squad-renamed), leaves Team Passives off the wiki pages (wiki-empty-many), or moves the clock 20 s per guide
// (slow-articles); many uses 50 Gold cards a page, so there are enough characters to cap. It can also send tag names
// and an excerpt with classes on every card (tagged), leave 5 characters and 5 pieces of Rare gear out of the squad
// builder or without a slot (squad-few-missing), or fail only Card 1's guide (one-article-down). Guides can answer with
// no Best teams section (articles-empty); the wiki can leave Card 1 out of its category (wiki-missing-page), list Gold
// Characters over two answers (wiki-paged), drop both Team Passives (wiki-empty), or drop 40 of 100 passives and every
// Good With section (wiki-some-empty).
const online = join(dir, 'online.mjs');
writeFileSync(
  online,
  `${trackTimeouts}const when = { fields: [{ label: 'Start', value: '1 October 2026, 16:00 UTC' }, { label: 'End', value: 'Permanent' }] };
const schedule = {
  pages: [
    { id: 'packs', sections: [{ title: 'Available Packs', records: [{ name: 'Pack', ...when }] }] },
    { id: 'challenges', sections: [{ title: 'Current Challenges', records: [] }, { title: 'Upcoming Challenges', records: [] }] },
    { id: 'realm_wars', sections: [{ title: 'Current Season', records: [{ name: 'Week', ...when }] }, { title: 'Upcoming Seasons', records: [] }] },
  ],
};
const change = process.env.STUB_CHANGE;
const realNow = Date.now;
let skew = 0;
Date.now = () => realNow() + skew;
const live = ['character', 'equipment', 'kameo'].flatMap((kind) =>
  Array.from({ length: { shrunk: 20, 'small-drop': 5 }[change] ?? 2 }, () => ({ kind, rarity: 'gold' })),
);
const lastPage = change === 'no-page-count' ? undefined : change === 'zero-pages' ? 0 : change === 'endless' ? 1000 : 2;
const noSlug = (n) => change === 'no-slug' || (change === 'one-no-slug' && n === 2);
const card = (n) => ({
  title: change === 'nameless' || (change === 'one-nameless' && n === 2) ? ' ' : 'Card ' + n,
  slug: noSlug(n) ? undefined : change === 'duplicate-slugs' ? 'card' : 'card-' + n,
  tags:
    change === 'no-rarity'
      ? []
      : change === 'tagged'
        ? [{ slug: 'gold', name: 'Gold' }, { name: 'Snare' }, { name: ' SNARE ' }, { name: 'Kameo' }, { name: 'Black Dragon' }, { name: '' }, {}]
        : [{ slug: 'gold' }],
  ...(change === 'tagged' ? { excerpt: '<p>Elder God, Netherrealm / Gold</p>' } : {}),
  image_url:
    change === 'no-art'
      ? undefined
      : change === 'object-art'
        ? { url: 'https://img.test/' + n }
        : (change === 'http-art' ? 'http://img.test/' : 'https://img.test/') + n,
  ...(change === 'thumbs' ? { image_thumb_2x_url: (n === 1 ? 'https://' : 'http://') + 'img.test/thumb/' + n } : {}),
});
// A big gold group with art and a silver group without: too few to show in the whole catalog. Or the same gold
// group plus one new character the site hasn't finished (no rarity, no art), or with a fifth of its titles blank.
// The Klash Tower changes (many and on) use the big gold group too, so there are enough characters to cap and count.
const many = [
  'many',
  'slow-articles',
  'articles-down',
  'articles-empty',
  'wiki-empty-many',
  'wiki-some-empty',
  'squad-renamed',
  'squad-characters-gone',
  'squad-few-missing',
  'page-art',
  'page-art-many',
  'page-art-late',
].includes(change);
function pageOf(url, current) {
  const silver = (n) => ({ title: 'Silver ' + n, slug: 'silver-' + n, tags: [{ slug: 'silver' }] });
  const gold = (n) => Array.from({ length: 50 }, (_, i) => card(n + '-' + i));
  // One new character the site hasn't finished, or a game update's worth (4), with or without slugs.
  const newCards = change === 'new-card' ? 1 : change === 'new-cards' || change === 'new-no-slugs' ? 4 : 0;
  const unfinished = newCards > 0 && String(url).includes('/characters/');
  const newCard = (i) => ({ title: 'New ' + i, slug: change === 'new-no-slugs' ? undefined : 'new-' + i });
  const fresh = unfinished && current === 1 ? Array.from({ length: newCards }, (_, i) => newCard(i)) : [];
  const data =
    change === 'small-group-no-art'
      ? [...gold(current), ...Array.from({ length: 5 }, (_, i) => silver(current + '-' + i))]
      : newCards
        ? [...gold(current), ...fresh]
        : change === 'many-nameless'
          ? gold(current).map((c, i) => (i < 10 ? { ...c, title: ' ' } : c))
          : many
            ? gold(current)
            : [card(current)];
  // Rare gear, so the tower's gear checks (Rare and Epic only) have gear to check.
  if (change === 'rare-gear' || change === 'squad-renamed' || change === 'squad-few-missing') {
    if (String(url).includes('/equipment/')) data.forEach((c) => (c.tags = [{ slug: 'rare' }]));
  }
  const perPage = data.length - fresh.length;
  const pages = Number.isInteger(lastPage) ? lastPage : 0;
  const total = pages * perPage + (unfinished ? newCards : 0) + (change === 'skipped-item' ? 1 : 0);
  if (change === 'kameo-only-suffix' && String(url).includes('/kameos/')) data[0] = { ...data[0], title: 'Kameo' };
  // The first Kameo on each page comes without art from the API (the first 7 on page 1 and 6 on page 2 for page-art-many, so no more than a tenth of the group goes without); its page answers below.
  if ((change === 'page-art' || change === 'page-art-late') && String(url).includes('/kameos/')) delete data[0].image_url;
  if (change === 'page-art-many' && String(url).includes('/kameos/')) data.slice(0, current === 1 ? 7 : 6).forEach((c) => delete c.image_url);
  // So is page 2's first character and piece of gear for page-art, whose pages live under their own categories.
  if (change === 'page-art' && current === 2 && !String(url).includes('/kameos/')) delete data[0].image_url;
  // Kameo titles as the site writes them ("Baraka - Klassic Kameo").
  if (change === 'thumbs' && String(url).includes('/kameos/')) data[0].title += ' Kameo';
  return { data, total };
}
// The squad builder, ratings, guides and wiki answer for the same cards the pages send. A character's squad-builder
// name is its title's first word and its team the rest ("Card" and "1"), as the site splits "Kabal" from "Black Dragon".
const cards = (category) =>
  [1, 2].flatMap((p) => pageOf('/' + category + '/', p).data).filter((c) => c.slug && c.title && c.title.trim());
const split = (title) => ({ name: { en: title.slice(0, title.indexOf(' ')) }, team: { en: title.slice(title.indexOf(' ') + 1) } });
const squad = () => ({
  characters:
    change === 'squad-characters-gone'
      ? []
      : cards('characters')
          .slice(change === 'squad-few-missing' ? 5 : 0)
          .map((c) => ({ code: c.slug, ...split(c.title), attack: { en: '50,000' }, health: { en: '100,000' }, rarity: 'diamond' })),
  equipment: cards('equipment').map((c, i) => ({
    code: 'gear-' + c.slug,
    name: { en: c.title },
    ...(change === 'squad-renamed' || (change === 'squad-few-missing' && i < 5) ? { kind: 'weapon' } : { type: 'weapon' }),
    finisherType: 'friendship',
    characterCodes: ['card-2'],
  })),
  kameos: [],
});
const nl = String.fromCharCode(10);
// A character page in the wiki's layout: an abilities table (name, classification, description), with its Team
// Passive row left out for wiki-empty-many, then a Good With section naming the other card.
const wikiPage = (title) =>
  [
    '==Abilities==',
    '{| class="article-table"',
    '|-',
    '| rowspan="2" |Some Ability',
    '| style="text-align:center;" |Passive',
    '| |Does something.',
    ...(change === 'wiki-empty-many' || change === 'wiki-empty' || (change === 'wiki-some-empty' && Number(title.split('2-')[1]) >= 10)
      ? []
      : ['| rowspan="2" |Upon tag-in', '| |Team Passive', '| |' + title.replace('/', ' ') + ' teammates do', "more '''damage'''."]),
    '|}',
    ...(change === 'wiki-some-empty' ? [] : ['=== Good With ===', '*[[Card/2|Card 2]]: helps.']),
    '=== Countered By ===',
    '*[[Card/1]]: hurts.',
  ].join(nl);
const wiki = (url) => {
  const q = new URL(url).searchParams;
  if (q.get('list') === 'categorymembers') {
    const gold = q.get('cmtitle') === 'Category:Gold Characters';
    const members = (gold ? cards('characters').map((c) => ({ title: c.title.replace(' ', '/') })) : []).filter(
      (m) => change !== 'wiki-missing-page' || m.title !== 'Card/1',
    );
    // Gold Characters in two answers: the first with a continue token, the second (asked with it) with the rest.
    if (change === 'wiki-paged' && gold) {
      return q.get('cmcontinue') === 'x'
        ? { query: { categorymembers: members.slice(1) } }
        : { query: { categorymembers: members.slice(0, 1) }, continue: { cmcontinue: 'x', continue: '-||' } };
    }
    return { query: { categorymembers: members } };
  }
  const pages = (q.get('titles') ?? '').split('|').map((title) => ({ title, revisions: [{ slots: { main: { content: wikiPage(title) } } }] }));
  return { query: { pages } };
};
globalThis.fetch = async (url, opts = {}) => {
  note(url, opts);
  if (change === 'slow') skew += 61_000;
  const at = String(url);
  const page = /[?&]page=(\\d+)/.exec(at);
  const current = page && (change === 'repeated-page' ? 1 : Number(page[1]));
  // A page count that shrinks from 3 to 2 after the first page, with no item count to give it away.
  const shifting = change === 'shifting-pages';
  const ok = (body) => ({ ok: true, status: 200, json: async () => body });
  const failed = { ok: false, status: 500 };
  if (page) {
    const { data, total } = pageOf(at, current);
    const meta = {
      last_page: shifting ? (current === 1 ? 3 : 2) : lastPage,
      current_page: current,
      ...(change === 'no-total' || shifting ? {} : { total }),
    };
    return ok({ data, meta });
  }
  if (at.endsWith('/squad-builder-options')) return change === 'no-squad' ? failed : ok(squad());
  if (at.includes('/api/rating?')) {
    if (change === 'no-rating') return failed;
    const characters = at.includes('section=characters');
    // Card 2 has a score but no votes yet, and gear Card 1 a score that isn't a number: neither is written.
    return ok({
      data: characters
        ? [{ title: 'Card 1', average_score: 4.46, votes_count: 6 }, { title: 'Card 2', average_score: 3.9, votes_count: 0 }]
        : [{ title: 'Card 1', average_score: '4', votes_count: 3 }],
    });
  }
  if (at.includes('/api/articles/')) {
    if (change === 'slow-articles') skew += 20_000;
    if (change === 'articles-down' || (change === 'one-article-down' && at.endsWith('/card-1'))) return failed;
    const partner = many ? 'card-2-0' : 'card-2';
    const html = 'Pair with <a href="/en/category/characters/' + partner + '">Card 2</a>.';
    return ok({ data: { editorial_guide: { sections: change === 'articles-empty' ? [] : [{ key: 'best_teams', html }] } } });
  }
  // A card page, as the site serves it: card-1-0's main card image goes through the site's resizer; any other page has
  // no card image. For page-art-many, card-1-1's page fails (HTTP 500), card-1-2's request throws, card-1-3's card
  // image (after another image) is the file itself, card-1-4's is on another site, and every other page has a resized
  // card image. page-art-late moves the clock on 5 minutes a page, past the point where the run stops asking.
  if (at.startsWith('https://mkmobilebase.com/en/category/')) {
    const slug = at.slice(at.lastIndexOf('/') + 1);
    if (change === 'page-art-late') skew += 300_000;
    const odd = change === 'page-art-many' ? slug : '';
    if (odd === 'card-1-1') return failed;
    if (odd === 'card-1-2') throw new Error('connection reset');
    // card-2-0's page has moved: the site answers with another page.
    const moved = odd === 'card-2-0' ? { redirected: true, url: 'https://mkmobilebase.com/en/category/kameos' } : {};
    // Gear pages mark their card image mk-gear-card__image, as the site does. card-1-3's card image has its class first,
    // after another image. card-1-5's page has only a placeholder class variant, card-1-6's has two card images (a grid
    // of other cards) and card-2-2's shows only a character's card, so none of those three is taken.
    const img = slug === 'card-1-0'
      ? '<img alt="Card 1" class="mk-kameo-card__image" src="/_ipx/f_webp&amp;q_80/images/kameo/Card_1.webp-1.webp">'
      : change === 'page-art' && at.includes('/equipment/')
        ? '<img alt="Card 2-0" class="mk-gear-card__image" src="/_ipx/f_webp/images/equipment/card-2-0.webp">'
        : odd === 'card-1-3'
          ? '<img alt="" src="/images/class/outworld.png"><img class="mk-kameo-card__image big" alt="Card 1-3" src="/images/kameo/Card_1-3.png">'
          : odd === 'card-1-4'
            ? '<img alt="Card 1-4" class="mk-kameo-card__image" src="https://cdn.test/images/kameo/Card_1-4.webp">'
            : odd === 'card-1-5'
              ? '<img alt="" class="mk-kameo-card__image--placeholder" src="/images/kameo/blank.webp">'
              : odd === 'card-2-2'
                ? '<img alt="Card 9" class="mk-card__image" src="/images/characters/Card_9.webp">'
              : odd === 'card-1-6'
                ? '<img alt="" class="mk-kameo-card__image" src="/images/kameo/a.webp"><img alt="" class="mk-kameo-card__image" src="/images/kameo/b.webp">'
                : odd
                  ? '<img alt="" class="mk-kameo-card__image" src="/_ipx/s_200x300/images/kameo/' + slug + '.jpg">'
                  : '<img alt="" src="/images/class/outworld.png">';
    return { ok: true, status: 200, ...moved, text: async () => '<html><body>' + img + '</body></html>' };
  }
  if (at.startsWith('https://mortalkombat-mobile.fandom.com/')) return change === 'wiki-down' ? failed : ok(wiki(at));
  if (at.endsWith('/events.json')) return ok({ seasons: [] });
  if (at.endsWith('/catalog.json')) {
    return change === 'no-live-copy' ? { ok: false, status: 404 } : ok({ fetchedAt: '2026-10-20T17:30:00.000Z', items: live });
  }
  return ok(schedule);
};
`,
);

/** A wiki API address the way the catalog script builds it (format and formatversion first). */
const wikiUrl = (params) => {
  const u = new URL('https://mortalkombat-mobile.fandom.com/api.php');
  for (const [k, v] of Object.entries({ format: 'json', formatversion: '2', ...params })) u.searchParams.set(k, v);
  return u.href;
};

/** Runs the copy of a download script in `root` with MK Mobile Base answering, changed as `change` says. */
const spawnOnline = (root, script, change = '', env = {}) =>
  spawnSync(process.execPath, ['--import', pathToFileURL(online).href, join(root, 'scripts', script)], {
    encoding: 'utf8',
    timeout: 20_000,
    // CATALOG_ACCEPT_DROP pinned too, so one left set in the shell after a real reset can't change these runs.
    env: { ...process.env, PAGES_URL: 'https://live.test/mkmax', STUB_CHANGE: change, CATALOG_ACCEPT_DROP: '', ...env },
  });

/**
 * Runs a copy of a download script, writing into a scratch public folder, with MK Mobile Base answering (changed as
 * `change` says): its exit code, its errors, the requests it made, and whether it wrote catalog.json.
 */
function runOnline(script, change = '', localCatalog = null, env = {}) {
  const root = scratchRepo(script);
  writeFileSync(join(root, 'public', 'events.json'), '{"seasons":[]}\n');
  if (localCatalog) writeFileSync(join(root, 'public', 'catalog.json'), JSON.stringify(localCatalog));
  const result = spawnOnline(root, script, change, env);
  return {
    status: result.status,
    stderr: result.status ? result.stderr : '',
    requests: requestsOf(result.stderr),
    wroteCatalog: localCatalog
      ? JSON.parse(readFileSync(join(root, 'public', 'catalog.json'), 'utf8')).fetchedAt !== localCatalog.fetchedAt
      : existsSync(join(root, 'public', 'catalog.json')),
  };
}

describe('download scripts', () => {
  // Generated on 2026-10-25 (/ship pre-gate, pr-ci run 6)
  // Value: protects=a deploy whose MK Mobile Base download fails or stalls still goes out with the live copy, within
  // minutes; fails_when=a script's request loses its time limit (a stalled site would then hold the deploy until the
  // job's limit and fail it), or a failed download exits 0 or writes the file, so the workflow skips its fallback or
  // ships a broken copy; why_new=the time limits were added on this branch and nothing ran the scripts; seam=fetch is
  // replaced in the script's own process; no_claim=the 30-second length, or the workflow's curl fallback itself
  it('fail without writing when MK Mobile Base is unreachable, with a time limit on each request', () => {
    // The scripts spelled out from the repo root, so gstack's pre-ship check maps this test to them.
    expect([
      runOffline(join(here, '..', 'scripts', 'fetch-events.mjs'), join(here, '..', 'public', 'events.json')),
      runOffline(join(here, '..', 'scripts', 'fetch-catalog.mjs'), join(here, '..', 'public', 'catalog.json')),
    ]).toEqual([
      {
        status: 1,
        requests: [{ url: 'https://mkmobilebase.com/api/events/schedule', limited: true }],
        unchanged: true,
      },
      {
        status: 1,
        requests: [{ url: 'https://mkmobilebase.com/api/categories/characters/articles?per_page=100&page=1', limited: true }],
        unchanged: true,
      },
    ]);
  }, 45_000);

  // Extended by /ship coverage audit on 2026-10-25 (pr-ci run 6): every request, not just the first, has a time limit.
  // Value: protects=a stall on a later page or category from MK Mobile Base fails the script so the deploy falls back
  // instead of waiting, and a stall on the live events.json or catalog.json is cut off so the script goes on with the
  // local copy; fails_when=a refactor fetches later pages or categories, or a live copy, without the signal;
  // why_new=the offline run above fails on the first request, so it never reaches the others; seam=none (fetch is
  // replaced in the script's own process, and copies of the scripts write into a scratch folder); no_claim=the
  // 30-second length
  // Extended on 2026-11-15 (Klash Tower data, PR 1): the squad builder, ratings, each character's guide and the wiki.
  // Value: protects=every new Klash Tower request has the same time limit, in the order the script makes them;
  // fails_when=one of the new requests is made without a signal, or an extra or missing request appears; why_new=the
  // catalog script only asked for category pages and the live copy before; seam=none; no_claim=the wiki's own limits
  it('put a time limit on every request when MK Mobile Base answers', () => {
    const page = (category, n) => `https://mkmobilebase.com/api/categories/${category}/articles?per_page=100&page=${n}`;
    const limited = (url) => ({ url, limited: true });
    expect([runOnline('fetch-events.mjs'), runOnline('fetch-catalog.mjs')]).toEqual([
      {
        status: 0,
        stderr: '',
        requests: ['https://mkmobilebase.com/api/events/schedule', 'https://live.test/mkmax/events.json'].map(limited),
        wroteCatalog: false,
      },
      {
        status: 0,
        stderr: '',
        requests: [
          ...['characters', 'equipment', 'kameos'].flatMap((c) => [page(c, 1), page(c, 2)]),
          'https://mkmobilebase.com/api/squad-builder-options',
          'https://mkmobilebase.com/api/rating?section=characters&locale=en',
          'https://mkmobilebase.com/api/rating?section=equipment&locale=en',
          'https://live.test/mkmax/catalog.json',
          'https://mkmobilebase.com/api/articles/card-1',
          'https://mkmobilebase.com/api/articles/card-2',
          wikiUrl({ action: 'query', list: 'categorymembers', cmtitle: 'Category:Diamond Characters', cmlimit: '500', cmnamespace: '0' }),
          wikiUrl({ action: 'query', list: 'categorymembers', cmtitle: 'Category:Gold Characters', cmlimit: '500', cmnamespace: '0' }),
          wikiUrl({ action: 'query', prop: 'revisions', rvprop: 'content', rvslots: 'main', titles: 'Card/1|Card/2' }),
        ].map(limited),
        wroteCatalog: true,
      },
    ]);
  }, 45_000);

  // Generated on 2026-10-25 (/ship adversarial review, pr-ci run 6)
  // Value: protects=a catalog answer in a changed shape fails the script, so the deploy keeps the live catalog instead
  // of shipping part of it, running until the 5-minute deadline, or shipping cards without art; fails_when=the page
  // count check or the art check is dropped or loosened; why_new=the script only failed on an empty category; seam=none
  // (STUB_CHANGE only changes the stand-in's answers); no_claim=the 10% allowance
  // Extended by /ship coverage audit on 2026-10-25 (pr-ci run 7): a page count of zero, and cards with no rarity.
  // Value: protects=a catalog answer whose page count is zero (which stopped after page 1 before this branch) or whose
  // cards lost their rarity tags fails, so the deploy keeps the live catalog instead of shipping only the first page of
  // each category, or cards the app can't sort by rarity; fails_when=the page count check stops rejecting zero, or
  // rarity leaves the list of fields every card must mostly have; why_new=no-art only reaches the image half of that
  // check, and no case had a page count below 1; seam=none (STUB_CHANGE only changes the stand-in's answers);
  // no_claim=the 10% allowance, or a rarity read from the excerpt instead of the tags
  // Extended by /ship adversarial review on 2026-10-26 (pr-ci run 7): pages the site didn't send, repeated cards, a
  // catalog far smaller than the live one, and a download still going after 5 minutes.
  // Value: protects=a site that ignores the page asked for, repeats cards, loses a kind and rarity's cards, or answers
  // so slowly the build job would end first fails the script, so the deploy keeps the live catalog; fails_when=the
  // repeat check, the comparison with the live copy or the overall deadline is dropped;
  // why_new=each of these passed every earlier check; seam=none (STUB_CHANGE only changes the stand-in's answers and
  // clock); no_claim=the 90% and 5-minute values, or a live copy that can't be read (the committed one is used)
  // Extended by /ship review on 2026-10-26 (pr-ci run 10): each case must be caught by its own check.
  // Value: protects=every bad answer is rejected by the check written for it; fails_when=a check is dropped while a
  // later one (the item count added on this branch) still fails the same case; why_new=the cases asserted the exit
  // code and that nothing was written, not which check failed them; seam=none; no_claim=the wording of each error
  // beyond the matched phrase
  // Changed by /ship review on 2026-10-26 (pr-ci run 20, owner decision D1 A): items with no name or slug fail only
  // when a whole category has none, or past the allowance (many-nameless); one alone is left out (the test below).
  it("fail without writing when MK Mobile Base's catalog answers look wrong or come too slowly", () => {
    // Each change is matched to the check that should catch it, so a case can't stay green because another check
    // (the item count, say) fails it first.
    const reasons = {
      'no-page-count': 'unexpected page data',
      'zero-pages': 'unexpected page data',
      endless: 'unexpected page data',
      'no-art': 'items have no image',
      'no-rarity': 'items have no rarity',
      'repeated-page': 'the same item came back twice',
      'duplicate-slugs': 'the same item came back twice',
      shrunk: 'down from',
      slow: 'still downloading after 5 minutes',
      nameless: 'items have no slug or name',
      'many-nameless': 'items have no slug or name',
      'skipped-item': 'the site says',
      'small-group-no-art': 'cards have no image',
      'kameo-only-suffix': 'items have no slug or name',
      'shifting-pages': 'the page count changed',
      'no-slug': 'items have no slug or name',
      'object-art': 'items have no image',
      'http-art': 'items have no image',
      // Klash Tower data (2026-11-15): MK Mobile Base failing, or renaming the fields the tower needs, fails the
      // refresh like the catalog pages do (it's the same site).
      'no-squad': 'squad-builder-options: HTTP 500',
      'squad-characters-gone': 'characters with no squad data',
      'squad-renamed': 'gear with no slot',
      'no-rating': 'rating characters: HTTP 500',
      'articles-down': 'requests failed',
    };
    const outcome = (change) => {
      const { status, stderr, wroteCatalog } = runOnline('fetch-catalog.mjs', change);
      return { change, status, wroteCatalog, caughtBy: Object.values(reasons).find((r) => stderr.includes(r)) };
    };
    const changes = Object.keys(reasons);
    expect(changes.map(outcome)).toEqual(
      changes.map((change) => ({ change, status: 1, wroteCatalog: false, caughtBy: reasons[change] })),
    );
  }, 45_000);

  // Generated on 2026-10-26 (/ship review, pr-ci run 7 pass 4)
  // Value: protects=the comparison with an earlier catalog uses the newest copy (so committing a fresh catalog.json
  // resets it after a real removal), lets a small group lose a card or two, and doesn't fail when there's no earlier
  // copy (a first deploy); fails_when=the local copy stops standing in or being preferred when newer, an unreadable
  // live copy fails the download, or the allowance for small groups goes; why_new=every earlier case had a readable
  // live copy and no local one; seam=none (STUB_CHANGE only changes the stand-in's answers); no_claim=the exact
  // allowance (the run 20 rows below pin its tenth and its floor of 3)
  // Extended on 2026-10-26 (/ship coverage, pr-ci run 20): a big group losing a tenth of its cards, and more.
  // Value: protects=a group of 110 cards may lose 10 but one of 120 can't lose 20, and one of 6 can't lose 4, so a site
  // that loses a sixth of a big group or most of a small one still falls back; fails_when=the tenth in the shared
  // allowance (tooMany) is loosened or tightened, e.g. to a half, or its floor of 3 is raised; why_new=every earlier
  // comparison had 20 cards a group at most, so the tenth never decided one, and none lost more than 3; seam=none (a
  // newer committed copy holds the bigger groups); no_claim=the art check's own use of the allowance beyond this
  // shared helper
  it('compare a catalog with the newest earlier copy, allowing a small group to lose a few cards', () => {
    const gold = (count) =>
      ['character', 'equipment', 'kameo'].flatMap((kind) => Array(count).fill({ kind, rarity: 'gold' }));
    const local = (fetchedAt, count) => ({ fetchedAt, items: gold(count) });
    const outcome = (change, localCatalog) => {
      const { status, wroteCatalog } = runOnline('fetch-catalog.mjs', change, localCatalog);
      return { status, wroteCatalog };
    };
    expect([
      outcome('no-live-copy'),
      outcome('no-live-copy', local('2026-10-01T17:30:00.000Z', 20)),
      outcome('shrunk', local('2026-10-25T17:30:00.000Z', 2)),
      outcome('', local('2026-10-01T17:30:00.000Z', 20)),
      outcome('small-drop'),
      outcome('', { items: gold(20) }),
      // A hand-edited copy with malformed items: only its real cards are compared.
      outcome('', { fetchedAt: '2026-10-25T17:30:00.000Z', items: [null, 'card', { rarity: 'gold' }, ...gold(2)] }),
      // The download has 100 Gold cards of each kind: down 10 from 110 is within a tenth, down 20 from 120 isn't.
      outcome('new-card', local('2026-10-25T17:30:00.000Z', 110)),
      outcome('new-card', local('2026-10-25T17:30:00.000Z', 120)),
      // A small group losing 4 of 6 is past the floor of 3, so it falls back too.
      outcome('', local('2026-10-25T17:30:00.000Z', 6)),
    ]).toEqual([
      { status: 0, wroteCatalog: true },
      { status: 1, wroteCatalog: false },
      { status: 0, wroteCatalog: true },
      { status: 0, wroteCatalog: true },
      { status: 0, wroteCatalog: true },
      { status: 0, wroteCatalog: true },
      { status: 0, wroteCatalog: true },
      { status: 0, wroteCatalog: true },
      { status: 1, wroteCatalog: false },
      { status: 1, wroteCatalog: false },
    ]);
  }, 45_000);

  // Generated on 2026-10-26 (/ship review, pr-ci run 8 pass 3)
  // Value: protects=after a real removal the owner can run CATALOG_ACCEPT_DROP=1 npm run catalog and commit the fresh
  // catalog, so the daily deploy stops falling back; fails_when=the switch stops skipping the comparison; why_new=the
  // documented reset wrote nothing, because the comparison still failed; seam=none (an environment variable the owner
  // sets); no_claim=that later deploys compare with the committed copy (the newest-copy test covers that)
  it('write a catalog with far fewer cards when the drop is accepted', () => {
    const { status, wroteCatalog } = runOnline('fetch-catalog.mjs', 'shrunk', null, { CATALOG_ACCEPT_DROP: '1' });
    expect({ status, wroteCatalog }).toEqual({ status: 0, wroteCatalog: true });
  }, 45_000);

  // Generated on 2026-10-26 (/ship review, pr-ci run 8 pass 4)
  // Extended on 2026-10-26 (/ship adversarial review, pr-ci run 20): four unfinished cards at once, as after an update.
  // Value: protects=a healthy catalog still deploys when the site has a new card it hasn't finished (no rarity or art
  // yet), or four of them, or stops sending its item count; fails_when=one unfinished card fails a whole group (the
  // earlier all-of-a-group rule), cards without a rarity are counted as a group of their own, or a missing total is
  // treated as a mismatch; why_new=every passing case had finished cards and a total; seam=none (STUB_CHANGE only
  // changes the stand-in's answers); no_claim=how many unfinished cards are too many
  // Extended by /ship coverage audit on 2026-11-16 (Klash Tower data, PR 1, pass 2): a few cards missing from the
  // squad builder.
  // Value: protects=a few Gold characters missing from the squad builder, or Rare gear without a slot (5 of 100 each,
  // as after an update), don't stop the refresh; fails_when=the tower health checks fail on any missing card or more
  // than 3, not a tenth; why_new=only all-missing cases ran; seam=none; no_claim=the exact tenth
  // Extended by /ship plan audit on 2026-11-16 (Klash Tower data, PR 1): what the missing cards are written with.
  // Value: protects=a character the squad builder doesn't list is written with no team or stats while the rest keep
  // theirs, and gear sent without a slot is written without one; fails_when=an unmatched card is given another card's
  // or a default's fields; why_new=the row only checked the catalog was written; seam=none; no_claim=real site names
  it("write the catalog with a new unfinished card, or when the site doesn't send a count", () => {
    const outcome = (change) => {
      const { status, wroteCatalog } = runOnline('fetch-catalog.mjs', change);
      return { change, status, wroteCatalog };
    };
    expect(['new-card', 'new-cards', 'no-total', 'squad-few-missing'].map(outcome)).toEqual([
      { change: 'new-card', status: 0, wroteCatalog: true },
      { change: 'new-cards', status: 0, wroteCatalog: true },
      { change: 'no-total', status: 0, wroteCatalog: true },
      { change: 'squad-few-missing', status: 0, wroteCatalog: true },
    ]);
    const root = scratchRepo('fetch-catalog.mjs');
    const { status } = spawnOnline(root, 'fetch-catalog.mjs', 'squad-few-missing');
    const items = status ? [] : JSON.parse(readFileSync(join(root, 'public', 'catalog.json'), 'utf8')).items;
    const characters = items.filter((i) => i.kind === 'character' && i.rarity === 'gold');
    const gear = items.filter((i) => i.kind === 'equipment' && i.rarity === 'rare');
    const missing = characters.filter((i) => !i.team);
    const slotless = gear.filter((i) => !i.slot);
    expect({
      missing: missing.length > 0 && missing.length < characters.length / 10,
      missingBare: missing.every((i) => i.attack === undefined && i.health === undefined),
      restMatched: characters.filter((i) => i.team).every((i) => i.attack === 50000),
      slotless: slotless.length > 0 && slotless.length < gear.length / 10,
    }).toEqual({ missing: true, missingBare: true, restMatched: true, slotless: true });
  }, 45_000);

  // Generated on 2026-12-03 (Kameo art from the card page)
  // Value: protects=a card the API sends no art for (Mileena - Assassin, Noob Saibot - MK1) gets the file its page
  // shows, not the resizer address in front of it, and a page without a card image leaves the card without art;
  // fails_when=the page fallback goes, keeps the /_ipx/ prefix, takes an image that isn't the card's, or asks for the
  // page without a time limit; why_new=every card in the stand-in had art from the API; seam=none
  // (STUB_CHANGE only changes the stand-in's answers); no_claim=that the site keeps this page layout
  // Generated on 2026-12-03 (/gstack-ship coverage audit, kameo art)
  // Value: protects=at most 10 pages a run, none once the run is a minute from its deadline, and a page that fails
  // (HTTP 500 or a thrown request) or names a file on another site leaves that card without art while the run still
  // writes the catalog; a card image named without the resizer, or after another image, is still taken; characters'
  // and gear's pages are asked under their own categories; fails_when=the 10-page cap or the deadline check goes, a
  // failed page fails the whole run or isn't logged, an address off the site is joined onto it, only resized addresses
  // are read, or a kind's page path is wrong (Noob Saibot - MK1 is a character); why_new=the first run here had 2
  // Kameo pages, both answering, every card image resized and no clock moving; seam=none (STUB_CHANGE only changes the
  // stand-in's answers and clock); no_claim=which 10 cards a run with more picks beyond Kameos first, then catalog order
  // Extended by /gstack-ship review on 2026-12-03 (kameo art): gear's mk-gear-card__image, Kameos asked first, a page
  // with only a placeholder or with several card images taking none (and saying why), and a card whose page shows
  // nothing keeping the earlier copy's page art; fails_when=gear's class isn't read, the order goes back to catalog
  // order, a placeholder or a grid image is taken, a quiet page logs nothing, or earlier page art is dropped
  // Extended by /gstack-ship review round 2 on 2026-12-03: only the card's own kind's class counts (another kind's card
  // on the page isn't taken), a class written first still matches, a page that redirects gives no art, and cards that
  // had page art before are asked after the rest
  it("take a card's art from its page when the API sends none", () => {
    const run = (change, earlier = null) => {
      const root = scratchRepo('fetch-catalog.mjs');
      if (earlier) writeFileSync(join(root, 'public', 'catalog.json'), JSON.stringify(earlier));
      const { status, stderr } = spawnOnline(root, 'fetch-catalog.mjs', change);
      const items = status ? [] : JSON.parse(readFileSync(join(root, 'public', 'catalog.json'), 'utf8')).items;
      const art = (slug, kind = 'kameo') => items.find((i) => i.kind === kind && i.slug === slug)?.image;
      const pages = requestsOf(stderr).filter((r) => r.url.includes('/en/category/'));
      const warned = stderr.split('\n').filter((line) => line.startsWith('page art: '));
      return { status, art, pages, warned };
    };
    const { status, art, pages, warned } = run('page-art');
    // An earlier copy, newer than the live one, that had page art for Kameo card-2-0, whose page now shows none.
    const kept = 'https://mkmobilebase.com/images/kameo/earlier.webp';
    const earlier = { fetchedAt: '2026-11-30T17:30:00.000Z', items: [{ kind: 'kameo', name: 'Card 2-0', rarity: 'gold', image: kept }] };
    const withEarlier = run('page-art', earlier);
    expect([status, art('card-1-0'), art('card-2-0'), art('card-1-1'), art('card-2-0', 'equipment'), pages, warned]).toEqual([
      0,
      'https://mkmobilebase.com/images/kameo/Card_1.webp-1.webp',
      undefined,
      'https://img.test/1-1',
      'https://mkmobilebase.com/images/equipment/card-2-0.webp',
      [
        { url: 'https://mkmobilebase.com/en/category/kameos/card-1-0', limited: true },
        { url: 'https://mkmobilebase.com/en/category/kameos/card-2-0', limited: true },
        { url: 'https://mkmobilebase.com/en/category/characters/card-2-0', limited: true },
        { url: 'https://mkmobilebase.com/en/category/equipment/card-2-0', limited: true },
      ],
      ['page art: card-2-0: no card image on the page', 'page art: card-2-0: no card image on the page'],
    ]);
    // A card that had page art before is asked after the ones that never had any.
    const order = withEarlier.pages.map((r) => r.url.split('/category/')[1]);
    expect([withEarlier.status, withEarlier.art('card-2-0'), withEarlier.art('card-2-0', 'character'), order]).toEqual([
      0,
      kept,
      undefined,
      ['kameos/card-1-0', 'characters/card-2-0', 'equipment/card-2-0', 'kameos/card-2-0'],
    ]);
    // 13 Kameos without art from the API: the first 10 pages are asked, the last 3 cards wait for the next run.
    const many = run('page-art-many');
    const slugs = ['1-0', '1-1', '1-2', '1-3', '1-4', '1-5', '1-6', '2-0', '2-1', '2-2', '2-3'].map((n) => 'card-' + n);
    const late = run('page-art-late');
    expect({
      status: many.status,
      asked: many.pages.map((r) => r.url.split('/').pop()),
      art: Object.fromEntries(slugs.map((s) => [s, many.art(s)])),
      warned: many.warned,
      lateStatus: late.status,
      lateAsked: late.pages.map((r) => r.url.split('/').pop()),
      lateArt: [late.art('card-1-0'), late.art('card-2-0')],
    }).toEqual({
      status: 0,
      asked: slugs.slice(0, 10),
      art: {
        'card-1-0': 'https://mkmobilebase.com/images/kameo/Card_1.webp-1.webp',
        'card-1-1': undefined,
        'card-1-2': undefined,
        'card-1-3': 'https://mkmobilebase.com/images/kameo/Card_1-3.png',
        'card-1-4': undefined,
        'card-1-5': undefined,
        'card-1-6': undefined,
        'card-2-0': undefined,
        'card-2-1': 'https://mkmobilebase.com/images/kameo/card-2-1.jpg',
        'card-2-2': undefined,
        'card-2-3': undefined,
      },
      warned: [
        'page art: card-1-1: HTTP 500',
        'page art: card-1-2: connection reset',
        "page art: card-1-4: the card image is not one of the site's own image files",
        'page art: card-1-5: no card image on the page',
        'page art: card-1-6: 2 card images on the page',
        'page art: card-2-0: the page moved to https://mkmobilebase.com/en/category/kameos',
        'page art: card-2-2: no card image on the page',
      ],
      lateStatus: 0,
      lateAsked: ['card-1-0'],
      lateArt: ['https://mkmobilebase.com/images/kameo/Card_1.webp-1.webp', undefined],
    });
  }, 90_000);

  // Generated on 2026-10-26 (/ship coverage audit, pr-ci run 17)
  // Value: protects=each card in the written catalog keeps its https thumbnail, or its https full art when the
  // thumbnail isn't https; fails_when=the https check is applied after picking a field (an http thumbnail then hides
  // https full art and the card loses it) or the full art is preferred over the thumbnail; why_new=the stand-in never
  // sent a thumbnail and no case read the cards written; seam=none (STUB_CHANGE only changes the stand-in's answers);
  // no_claim=that the site's thumbnails load (the stand-in's links are made up)
  // Generated on 2026-10-26 (/ship coverage, pr-ci run 21): Kameos are written without the "Kameo" in their titles.
  // Value: protects=a Kameo is written under its name without the suffix, so it matches the user's Kameo cards and gets
  // their art; fails_when=the written name is the raw title while nameOf only filters (it was split out on this
  // branch); why_new=no stand-in Kameo title had the suffix; seam=none (STUB_CHANGE only changes the stand-in's
  // answers); no_claim=how the app matches "Baraka - Klassic" to "Baraka, Klassic"
  it("write each card's https thumbnail, or its full art when the thumbnail isn't https", () => {
    const root = scratchRepo('fetch-catalog.mjs');
    const { status } = spawnOnline(root, 'fetch-catalog.mjs', 'thumbs');
    const written = status ? null : JSON.parse(readFileSync(join(root, 'public', 'catalog.json'), 'utf8'));
    const cards = ['character', 'equipment', 'kameo'].flatMap((kind) => [
      { kind, name: 'Card 1', rarity: 'gold', slug: 'card-1', image: 'https://img.test/thumb/1' },
      { kind, name: 'Card 2', rarity: 'gold', slug: 'card-2', image: 'https://img.test/2' },
    ]);
    // Only the fields this test is about; the Klash Tower fields have their own test.
    const base = written?.items.map(({ kind, name, rarity, slug, image }) => ({ kind, name, rarity, slug, image }));
    expect([status, base]).toEqual([0, cards]);
  }, 45_000);

  // Generated on 2026-10-26 (/ship review, pr-ci run 20, owner decision D1 A)
  // Value: protects=an item the site hasn't finished (no name or no slug) is left out with a warning and the rest of
  // the catalog still ships; fails_when=one unfinished item fails the whole refresh again, or it's written without a
  // name or slug; why_new=a single nameless or slugless item used to fail the script; seam=none (STUB_CHANGE only
  // changes the stand-in's answers); no_claim=the allowance past which they fail (the bad-answer test's many-nameless
  // case covers that)
  it("leave out an item the site hasn't finished and write the rest", () => {
    const written = (change) => {
      const root = scratchRepo('fetch-catalog.mjs');
      const { status, stderr } = spawnOnline(root, 'fetch-catalog.mjs', change);
      const items = status ? [] : JSON.parse(readFileSync(join(root, 'public', 'catalog.json'), 'utf8')).items;
      const slugs = items.map((i) => i.kind + ' ' + i.slug);
      return { change, status, warned: /left out 1 unfinished item/.test(stderr), slugs };
    };
    const kinds = ['character', 'equipment', 'kameo'];
    expect(['one-nameless', 'one-no-slug'].map(written)).toEqual([
      { change: 'one-nameless', status: 0, warned: true, slugs: kinds.map((k) => k + ' card-1') },
      { change: 'one-no-slug', status: 0, warned: true, slugs: kinds.map((k) => k + ' card-1') },
    ]);
  }, 45_000);

  // Generated on 2026-10-26 (/ship coverage, pr-ci run 21)
  // Value: protects=a game update's worth of new characters with no slug yet (4 of 104) are all left out and the rest
  // ships; fails_when=the repeat check reads every item again rather than those kept, so slugless items look like one
  // item sent twice; why_new=every earlier case had one slugless item a category at most; seam=none (STUB_CHANGE only
  // changes the stand-in's answers); no_claim=the allowance past which they fail
  it('leave out several items with no slug rather than calling them repeats', () => {
    const { status, stderr } = spawnOnline(scratchRepo('fetch-catalog.mjs'), 'fetch-catalog.mjs', 'new-no-slugs');
    expect([status, /left out 4 unfinished item/.test(stderr)]).toEqual([0, true]);
  }, 45_000);

  // Extended by /ship coverage audit on 2026-10-26 (pr-ci run 8): a kind and rarity the download no longer has at all.
  // Value: protects=a catalog in which a whole kind and rarity is gone (the site renamed one rarity's tag, or dropped a
  // group) fails, so the deploy keeps the live catalog; fails_when=the comparison skips or excuses groups the new
  // download doesn't have, comparing only those still present; why_new=every earlier case kept each group with fewer
  // cards, never none; seam=none (a newer committed copy holds the group); no_claim=the exact allowance
  it('fail without writing when a kind and rarity is gone from the download', () => {
    const fetchedAt = '2026-10-25T17:30:00.000Z';
    const gold = ['character', 'equipment', 'kameo'].flatMap((kind) => Array(2).fill({ kind, rarity: 'gold' }));
    const diamonds = Array(10).fill({ kind: 'character', rarity: 'diamond' });
    const outcome = (items) => {
      const { status, wroteCatalog } = runOnline('fetch-catalog.mjs', '', { fetchedAt, items });
      return { status, wroteCatalog };
    };
    expect([outcome(gold), outcome([...gold, ...diamonds])]).toEqual([
      { status: 0, wroteCatalog: true },
      { status: 1, wroteCatalog: false },
    ]);
  }, 45_000);

  // Generated on 2026-11-15 (Klash Tower data, PR 1)
  // Value: protects=each Gold and Diamond character gets its team, stats, score, best teams, Team Passive and Good With
  // partners, and gear its slot, set and set owners, matched by name, with rarity still from the catalog's tags;
  // fails_when=the name join, a field mapping or the wiki parsing breaks, or the squad builder's wrong rarity is used;
  // why_new=the catalog had none of these fields; seam=none; no_claim=the real sites' answers (stand-ins)
  // Extended by /ship coverage audit on 2026-11-16 (Klash Tower data, PR 1, pass 2): ratings that don't count.
  // Value: protects=a card with no votes, or a score that isn't a number, gets no score; fails_when=the votes or number
  // check goes, so Card 2 is written with 3.9 or gear Card 1 with "4"; why_new=the stand-in only rated Card 1, with
  // votes; seam=none; no_claim=how the planner weighs few votes
  it('write the Klash Tower fields for each card, matched by name', () => {
    const root = scratchRepo('fetch-catalog.mjs');
    const { status } = spawnOnline(root, 'fetch-catalog.mjs');
    const items = status ? [] : JSON.parse(readFileSync(join(root, 'public', 'catalog.json'), 'utf8')).items;
    const pick = (kind, name) => {
      const { image: _image, slug: _slug, teamsAt, ...rest } = items.find((i) => i.kind === kind && i.name === name) ?? {};
      return { ...rest, asked: typeof teamsAt === 'string' };
    };
    expect([status, pick('character', 'Card 1'), pick('character', 'Card 2'), pick('equipment', 'Card 1'), pick('kameo', 'Card 1')]).toEqual([
      0,
      {
        kind: 'character',
        name: 'Card 1',
        rarity: 'gold',
        team: '1',
        attack: 50000,
        health: 100000,
        score: 4.5,
        votes: 6,
        bestTeams: ['Card 2'],
        passive: 'Card 1 teammates do more damage.',
        goodWith: ['Card 2'],
        asked: true,
      },
      // Its guide and Good With name only itself, so it has neither.
      { kind: 'character', name: 'Card 2', rarity: 'gold', team: '2', attack: 50000, health: 100000, passive: 'Card 2 teammates do more damage.', asked: true },
      { kind: 'equipment', name: 'Card 1', rarity: 'gold', slot: 'weapon', set: 'friendship', setFor: ['Card 2'], asked: false },
      { kind: 'kameo', name: 'Card 1', rarity: 'gold', asked: false },
    ]);
  }, 45_000);

  // Generated on 2026-11-15 (Klash Tower data, PR 1, owner decisions D9 A and D13 A)
  // Value: protects=a run asks about at most 80 characters' guides, those never asked first and then the longest ago,
  // keeps the earlier copy's partners for the rest, and starts no guide request in the last minute before the
  // deadline; fails_when=the cap, the order or the time budget goes, so a first run asks about every character and can
  // run out of time; why_new=new requests; seam=none (the stand-in moves the clock 20 s per guide for slow-articles);
  // no_claim=the site's real answer times
  // Extended by /ship coverage audit on 2026-11-16 (Klash Tower data, PR 1, pass 2): wiki pages 50 at a time.
  // Value: protects=all 100 characters' wiki pages are read, 50 titles a request; fails_when=the batch loop reads only
  // the first 50, or slices wrongly, so later characters lose their Team Passive; why_new=other runs had 2 characters or
  // checked one; seam=none; no_claim=the wiki's own limit
  it('ask about at most 80 guides a run, newest cards first, and stop before the deadline', () => {
    const names = (page) => Array.from({ length: 50 }, (_, i) => `Card ${page}-${i}`);
    // An earlier copy that asked about the Card 1-… characters, but none of the Card 2-… ones. Card 1-2 is left out:
    // names match in any word order, so it's the same card as Card 2-1.
    const local = {
      fetchedAt: '2026-10-25T17:30:00.000Z',
      items: names(1)
        .filter((name) => name !== 'Card 1-2')
        .map((name) => ({ kind: 'character', rarity: 'gold', name, teamsAt: '2026-11-01', bestTeams: ['Card 2-0'] })),
    };
    const root = scratchRepo('fetch-catalog.mjs');
    writeFileSync(join(root, 'public', 'catalog.json'), JSON.stringify(local));
    const run = spawnOnline(root, 'fetch-catalog.mjs', 'many');
    const asked = requestsOf(run.stderr).map((r) => r.url).filter((u) => u.includes('/api/articles/')).map((u) => u.split('/').pop());
    const items = run.status ? [] : JSON.parse(readFileSync(join(root, 'public', 'catalog.json'), 'utf8')).items;
    const kept = items.filter((i) => i.kind === 'character' && i.teamsAt === '2026-11-01');
    const slow = spawnOnline(scratchRepo('fetch-catalog.mjs'), 'fetch-catalog.mjs', 'slow-articles');
    const slowAsked = requestsOf(slow.stderr).filter((r) => r.url.includes('/api/articles/')).length;
    const wikiBatches = requestsOf(run.stderr)
      .map((r) => new URL(r.url))
      .filter((u) => u.searchParams.get('prop') === 'revisions')
      .map((u) => u.searchParams.get('titles').split('|').length);
    expect({
      status: run.status,
      asked: asked.length,
      newFirst: names(2).every((n) => asked.includes(n.toLowerCase().replace(' ', '-'))),
      kept: kept.length,
      keptPartners: kept.every((i) => i.bestTeams?.[0] === 'Card 2-0'),
      slowStatus: slow.status,
      slowStopped: slowAsked >= 4 && slowAsked < 80 && /stopped before the deadline/.test(slow.stderr),
      wikiBatches,
      lastPassive: items.find((i) => i.kind === 'character' && i.name === 'Card 2-49')?.passive,
    // 51 never asked (the 50 Card 2-… and Card 1-2) go first, then 29 of the 49 asked before; 20 keep their partners.
    }).toEqual({
      status: 0,
      asked: 80,
      newFirst: true,
      kept: 20,
      keptPartners: true,
      slowStatus: 0,
      slowStopped: true,
      wikiBatches: [50, 50],
      lastPassive: 'Card 2-49 teammates do more damage.',
    });
  }, 45_000);

  // Generated on 2026-11-15 (Klash Tower data, PR 1, owner decisions D4 A and D8 A)
  // Value: protects=when the wiki is down, or answers with far fewer Team Passives than the earlier copy had, every
  // character keeps the earlier copy's Team Passive and Good With and the catalog still refreshes; a healthy wiki
  // replaces them; fails_when=a wiki failure fails the catalog, ships empty passives, or a healthy wiki stops replacing
  // old text; why_new=new source; seam=none; no_claim=the real wiki's page layouts
  it('keep the earlier Team Passives when the wiki fails or reads as empty', () => {
    const earlierItems = (count) =>
      Array.from({ length: count }, (_, i) => ({
        kind: 'character',
        rarity: 'gold',
        name: count === 2 ? `Card ${i + 1}` : `Card ${1 + Math.floor(i / 50)}-${i % 50}`,
        passive: 'Old passive.',
        goodWith: ['Old partner'],
      }));
    const passiveOf = (change, count) => {
      const root = scratchRepo('fetch-catalog.mjs');
      writeFileSync(join(root, 'public', 'catalog.json'), JSON.stringify({ fetchedAt: '2026-10-25T17:30:00.000Z', items: earlierItems(count) }));
      const { status, stderr } = spawnOnline(root, 'fetch-catalog.mjs', change);
      const items = status ? [] : JSON.parse(readFileSync(join(root, 'public', 'catalog.json'), 'utf8')).items;
      const first = items.find((i) => i.kind === 'character' && /^Card 1(-0)?$/.test(i.name));
      return { change, status, passive: first?.passive, goodWith: first?.goodWith, warned: /keeping the earlier copy/.test(stderr) };
    };
    const paged = scratchRepo('fetch-catalog.mjs');
    const pagedRun = spawnOnline(paged, 'fetch-catalog.mjs', 'wiki-paged');
    const pagedItems = pagedRun.status ? [] : JSON.parse(readFileSync(join(paged, 'public', 'catalog.json'), 'utf8')).items;
    expect([
      passiveOf('wiki-down', 2),
      passiveOf('wiki-empty-many', 100),
      passiveOf('', 2),
      passiveOf('wiki-missing-page', 2),
      passiveOf('wiki-empty', 2),
      passiveOf('wiki-some-empty', 100),
      {
        status: pagedRun.status,
        askedRest: requestsOf(pagedRun.stderr).some((r) => new URL(r.url).searchParams.get('cmcontinue') === 'x'),
        passive: pagedItems.find((i) => i.kind === 'character' && i.name === 'Card 2')?.passive,
      },
    ]).toEqual([
      { change: 'wiki-down', status: 0, passive: 'Old passive.', goodWith: ['Old partner'], warned: true },
      // Only the passives are gone, so only they keep the earlier copy's ("Card 2" matches Card 2-2 in any word order).
      { change: 'wiki-empty-many', status: 0, passive: 'Old passive.', goodWith: ['Card 2-2'], warned: true },
      { change: '', status: 0, passive: 'Card 1 teammates do more damage.', goodWith: ['Card 2'], warned: false },
      // Card 1's page isn't in its category this time, so it keeps its own; Card 2's is read as usual.
      { change: 'wiki-missing-page', status: 0, passive: 'Old passive.', goodWith: ['Old partner'], warned: false },
      // Both passives gone is fewer than half, but only 2 fewer: real edits, so they're dropped.
      { change: 'wiki-empty', status: 0, passive: undefined, goodWith: ['Card 2'], warned: false },
      // 40 of 100 passives gone is more than 10 but not more than half, so the 60 read are used; every Good With
      // section is gone, so those keep the earlier copy's.
      { change: 'wiki-some-empty', status: 0, passive: 'Card 1-0 teammates do more damage.', goodWith: ['Old partner'], warned: true },
      { status: 0, askedRest: true, passive: 'Card 2 teammates do more damage.' },
    ]);
  }, 90_000);

  // Generated by /ship review on 2026-11-16 (Klash Tower data, PR 1, red team)
  // Value: protects=guides that still answer but name no partners (the site changed their layout) keep every
  // character's earlier partners, and those characters are asked again first; fails_when=the far-fewer check goes, so
  // 80 characters a run lose their partners; why_new=only failing guides were checked; seam=none; no_claim=the real
  // guide layout
  it('keep the earlier best teams when the guides answer with far fewer partners', () => {
    const root = scratchRepo('fetch-catalog.mjs');
    const earlierCard = (i) => ({ kind: 'character', rarity: 'gold', name: `Card 1-${i}`, teamsAt: '2026-11-01', bestTeams: ['Card 2-0'] });
    // Card 1-2 is left out: names match in any word order, so it's the same card as Card 2-1.
    const items = Array.from({ length: 50 }, (_, i) => i).filter((i) => i !== 2).map(earlierCard);
    writeFileSync(join(root, 'public', 'catalog.json'), JSON.stringify({ fetchedAt: '2026-10-25T17:30:00.000Z', items }));
    const { status, stderr } = spawnOnline(root, 'fetch-catalog.mjs', 'articles-empty');
    const written = status ? [] : JSON.parse(readFileSync(join(root, 'public', 'catalog.json'), 'utf8')).items;
    const kept = written.filter((i) => i.kind === 'character' && i.teamsAt === '2026-11-01' && i.bestTeams?.[0] === 'Card 2-0');
    expect({ status, kept: kept.length, warned: /best teams for 0 characters, down from 29/.test(stderr) }).toEqual({
      status: 0,
      kept: 49,
      warned: true,
    });
  }, 45_000);

  // Generated by /ship coverage audit on 2026-11-16 (Klash Tower data, PR 1, pass 2)
  // Value: protects=each card's effect, team and class tags are written lower case, once each, sorted, without its
  // rarity or "Kameo", and characters' and Kameos' classes from the excerpt, never gear's; fails_when=tagsOf or
  // classesOf stops filtering, trimming or deduping, or gear gets a class; why_new=stand-in cards had no tag names or
  // excerpt; seam=none; no_claim=the site's real tag names
  it("write each card's tags, and a character's or Kameo's classes", () => {
    const root = scratchRepo('fetch-catalog.mjs');
    const { status } = spawnOnline(root, 'fetch-catalog.mjs', 'tagged');
    const items = status ? [] : JSON.parse(readFileSync(join(root, 'public', 'catalog.json'), 'utf8')).items;
    const pick = (kind) => {
      const { rarity, tags, class: classes } = items.find((i) => i.kind === kind && i.name === 'Card 1') ?? {};
      return { kind, rarity, tags, classes };
    };
    const tags = ['black dragon', 'snare'];
    const classes = ['Elder God', 'Netherrealm'];
    expect([status, ...['character', 'equipment', 'kameo'].map(pick)]).toEqual([
      0,
      { kind: 'character', rarity: 'gold', tags, classes },
      { kind: 'equipment', rarity: 'gold', tags, classes: undefined },
      { kind: 'kameo', rarity: 'gold', tags, classes },
    ]);
  }, 45_000);

  // Generated by /ship coverage audit on 2026-11-16 (Klash Tower data, PR 1, pass 2)
  // Value: protects=a guide that fails keeps the card's earlier partners and leaves it first in line, and a guide that
  // names no partners clears stale ones; fails_when=a failed guide marks the card asked or drops its partners, or empty
  // guides keep old partners; why_new=only all-fail ran; seam=none; no_claim=the guide's real layout
  it("keep a character's earlier partners when its guide fails, and clear them when its guide names none", () => {
    const root = scratchRepo('fetch-catalog.mjs');
    const earlierCard = (name) => ({ kind: 'character', rarity: 'gold', name, teamsAt: '2026-11-01', bestTeams: ['Old partner'] });
    const local = { fetchedAt: '2026-10-25T17:30:00.000Z', items: [earlierCard('Card 1'), earlierCard('Card 2')] };
    writeFileSync(join(root, 'public', 'catalog.json'), JSON.stringify(local));
    const { status, stderr } = spawnOnline(root, 'fetch-catalog.mjs', 'one-article-down');
    const items = status ? [] : JSON.parse(readFileSync(join(root, 'public', 'catalog.json'), 'utf8')).items;
    const pick = (name) => {
      const { teamsAt, bestTeams } = items.find((i) => i.kind === 'character' && i.name === name) ?? {};
      return { name, askedAgain: typeof teamsAt === 'string' && teamsAt !== '2026-11-01', bestTeams };
    };
    expect([status, /articles: card-1: HTTP 500/.test(stderr), pick('Card 1'), pick('Card 2')]).toEqual([
      0,
      true,
      { name: 'Card 1', askedAgain: false, bestTeams: ['Old partner'] },
      // Its guide names only itself.
      { name: 'Card 2', askedAgain: true, bestTeams: undefined },
    ]);
  }, 45_000);

  // Extended by /ship coverage audit on 2026-10-26 (pr-ci run 8): cards with no rarity in the earlier copy.
  // Value: protects=an earlier copy with cards the site hadn't given a rarity yet (allowed up to a tenth) doesn't fail
  // the next deploy once those cards are tagged or gone, so the daily refresh doesn't stop; fails_when=cards without a
  // rarity are counted as their own group in the comparison; why_new=every earlier copy in these cases had a rarity on
  // each card; seam=none (a newer committed copy holds the cards); no_claim=cards without a rarity in the download
  // itself (the tenth allowance)
  it("don't fail when an earlier copy's cards without a rarity are gone", () => {
    const fetchedAt = '2026-10-25T17:30:00.000Z';
    const gold = ['character', 'equipment', 'kameo'].flatMap((kind) => Array(2).fill({ kind, rarity: 'gold' }));
    const unrated = Array(10).fill({ kind: 'character', rarity: null });
    const { status, wroteCatalog } = runOnline('fetch-catalog.mjs', '', { fetchedAt, items: [...gold, ...unrated] });
    expect({ status, wroteCatalog }).toEqual({ status: 0, wroteCatalog: true });
  }, 45_000);
});
