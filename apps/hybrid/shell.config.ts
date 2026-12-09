import { defineShell } from '@kestack/web-platform/shell/config';

/*
 * Hybrid's shells, described once: the iOS and Android apps
 * (`pnpm mobile`) and the desktop app (`pnpm dev:desktop`) are all made from
 * this, and the page reads it to sign in through the system and to say
 * when an installed app is out of date. Each shell loads the live site,
 * `url` unless `SHELL_URL` names a PR's preview or a dev server.
 */
export default defineShell({
  id: 'app.kishore.hybrid',
  name: 'Hybrid',
  url: 'https://hybrid.kishore.app',
  build: 2,
  minBuild: 2,
});
