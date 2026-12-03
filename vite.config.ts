import { configDefaults, defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';
import { execSync } from 'node:child_process';
import { CARD_ART } from './src/artCache.ts';

/**
 * Short commit id and commit date, shown in Settings so you can tell whether a device has picked up the latest deploy.
 * The commit date rather than the build date: the daily schedule refresh rebuilds the same commit, and a date that
 * changed every day would change the bundle with it, making every device download the app again and show the new-version
 * bar every day.
 */
function appVersion() {
  try {
    const id = process.env.GITHUB_SHA?.slice(0, 7) ?? execSync('git rev-parse --short HEAD').toString().trim();
    return `${id} · ${execSync('git log -1 --format=%cs').toString().trim()}`;
  } catch {
    return 'dev';
  }
}

export default defineConfig({
  // GitHub Pages serves the app from /<repo>/; the deploy and pull request workflows set BASE_PATH.
  base: process.env.BASE_PATH ?? '/',
  define: { __APP_VERSION__: JSON.stringify(appVersion()) },
  // Tests run from this checkout only: not from Claude Code worktrees nested under .claude/worktrees or from gstack's
  // local scratch files, which hold copies of the tests.
  test: { exclude: [...configDefaults.exclude, '.claude/worktrees/**', '.gstack/**'] },
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      // The app says when a new version is ready and reloads when the user taps Reload (appUpdate.ts), so nothing in
      // progress is thrown away by an update.
      registerType: 'prompt',
      includeAssets: ['icon.svg', 'logo-mark.svg', 'apple-touch-icon.png'],
      workbox: {
        // Prompt mode leaves this off, so a first visit would run without the service worker (no art or schedule kept
        // for offline) until the next load. Taking over at once changes nothing for an update, which still waits for
        // Reload; the plugin reloads (onNeedReload, turned off in appUpdate.ts) only after one has waited.
        clientsClaim: true,
        // Card art is hotlinked from MK Mobile Base and the MK Mobile wiki; keep a copy so thumbnails work offline.
        runtimeCaching: [
          // The event schedule changes daily: always try the network, fall back to the last copy offline. On a
          // connection that hangs rather than fails, the last copy is used after 4 seconds instead of leaving the
          // shop list, challenge dates and season end missing until the request gives up.
          {
            urlPattern: /\/events\.json$/,
            handler: 'NetworkFirst',
            options: { cacheName: 'events', networkTimeoutSeconds: 4, expiration: { maxEntries: 1 } },
          },
          // The card catalog is rebuilt daily too, and the Klash Tower tab needs it to list the pool and build floors:
          // kept the same way, so after one online visit the tower, the Maxed page and art lookups work offline.
          {
            urlPattern: /\/catalog\.json$/,
            handler: 'NetworkFirst',
            options: { cacheName: 'catalog', networkTimeoutSeconds: 4, expiration: { maxEntries: 1 } },
          },
          // The Klash Tower pool's art is left out (see src/artCache.ts), so it can't push your Cards art out of here.
          {
            urlPattern: CARD_ART,
            handler: 'CacheFirst',
            options: {
              cacheName: 'card-art',
              expiration: { maxEntries: 500, maxAgeSeconds: 60 * 60 * 24 * 90 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
        ],
      },
      manifest: {
        name: 'MK Max — Pack Planner',
        short_name: 'MK Max',
        description: 'Prioritize Mortal Kombat Mobile packs to max out your cards.',
        theme_color: '#0e0b0b',
        background_color: '#0e0b0b',
        display: 'standalone',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
  server: { host: true },
});
