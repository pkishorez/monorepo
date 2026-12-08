import type { CapacitorConfig } from '@capacitor/cli';

/*
 * The Android and iOS shells. Each bundles the built site (`dist/client`,
 * every page prerendered), so the app opens without the network and its
 * downloaded files are served from the app's own origin. The pages call
 * the API Worker whose URL `VITE_API_URL` gave the build: `pnpm native`
 * builds against a deployed Stage and syncs both projects.
 *
 * HYBRID_URL, when set, loads a live site instead (a dev server or a PR's
 * preview), for quick checks; files a download saved then open only on
 * Android.
 */

const url = process.env['HYBRID_URL'];

const config: CapacitorConfig = {
  appId: 'app.kishore.hybrid',
  appName: 'Hybrid',
  webDir: 'dist/client',
  ...(url === undefined
    ? {}
    : { server: { url, cleartext: url.startsWith('http://') } }),
};

export default config;
