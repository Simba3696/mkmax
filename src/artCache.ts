// Card art the service worker keeps for offline use (vite.config.ts), and the mark that keeps an image out of it.
//
// The Klash Tower pool can show art for every card it lists, several hundred, more than that store holds; kept there,
// they'd push out your Cards art, which then shows as initials offline. So pool rows ask for their art with this mark,
// which the store skips: offline the pool shows initials instead.

/** Image hosts whose art the service worker keeps, unless the link carries the pool mark. */
export const CARD_ART = /^https:\/\/(static\.wikia\.nocookie\.net|mkmobilebase\.com\/storage)\/(?!.*[?&]klash-pool(&|#|$))/;

const HOSTS = /^https:\/\/(static\.wikia\.nocookie\.net|mkmobilebase\.com\/storage)\//;

/** Whether a link carries the pool mark: a pool image, never a card's own art. */
export const isPoolArt = (url: string) => /[?&]klash-pool(&|#|$)/.test(url);

/** A link without the pool mark, for a card's own art: an image address copied from a pool row and pasted keeps it. */
export const withoutPoolMark = (url: string) =>
  url.replace(/\?klash-pool(&|(?=#)|$)/, (_m, amp: string) => (amp ? '?' : '')).replace(/&klash-pool(?=&|#|$)/, '');

/** The same image, marked so the service worker doesn't keep it; links it wouldn't keep anyway are left as they are. */
export function poolArt(url: string) {
  if (!HOSTS.test(url)) return url;
  // The mark goes before any #part: the browser never sends what follows the #, so a mark there wouldn't reach the
  // service worker.
  const hash = url.indexOf('#');
  const [path, part] = hash < 0 ? [url, ''] : [url.slice(0, hash), url.slice(hash)];
  return `${path}${path.includes('?') ? '&' : '?'}klash-pool${part}`;
}
