import type { PluginPackageInfo } from '@kestack/web-platform/plugins/node';
import type { MobileAppConfig } from '../../config/index.ts';

export const WEB_DIR = '.shell/mobile';

export const OWN_HOSTNAME = 'kestack-page.invalid';

export const ownPages = (shell: MobileAppConfig): boolean =>
  shell.mobile.pages !== undefined;

const allowNavigation = (shell: MobileAppConfig, url: string) => {
  const hosts = shell.mobile.allowNavigation ?? [];
  if (!ownPages(shell))
    return hosts.length > 0 ? { allowNavigation: hosts } : {};
  return { allowNavigation: [new URL(url).hostname, ...hosts] };
};

const KEYBOARD = { Keyboard: { resize: 'none', resizeOnFullScreen: true } };

export const carried = (
  plugins: ReadonlyArray<PluginPackageInfo>,
): Readonly<Record<string, string>> =>
  Object.fromEntries(
    plugins
      .filter((plugin) => plugin.hasCapacitorNative)
      .map((plugin) => [plugin.name, plugin.version]),
  );

const pluginsConfig = (plugins: Readonly<Record<string, string>>) => ({
  ...KEYBOARD,
  Kestack: { plugins },
});

export const capacitorConfig = (
  shell: MobileAppConfig,
  url: string,
  plugins: Readonly<Record<string, string>> = {},
) =>
  ownPages(shell)
    ? {
        appId: shell.id,
        appName: shell.name,
        webDir: WEB_DIR,
        server: { hostname: OWN_HOSTNAME, ...allowNavigation(shell, url) },
        plugins: pluginsConfig(plugins),
      }
    : {
        appId: shell.id,
        appName: shell.name,
        webDir: WEB_DIR,
        server: {
          url,
          errorPath: 'offline.html',
          ...allowNavigation(shell, url),
        },
        ios: { limitsNavigationsToAppBoundDomains: true },
        plugins: pluginsConfig(plugins),
      };

export const shellJson = (shell: MobileAppConfig, url: string) =>
  `${JSON.stringify({ id: shell.id, name: shell.name, url, build: shell.mobile.build }, null, 2)}\n`;

const escape = (text: string) =>
  text.replace(
    /[&<>"']/g,
    (char) =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[
        char
      ]!,
  );

export const offlinePage = (
  shell: MobileAppConfig,
  url: string,
) => `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
    <title>${escape(shell.name)}</title>
    <style>
      :root { color-scheme: light dark; font: 16px/1.5 system-ui, sans-serif; }
      body { margin: 0; min-height: 100dvh; display: grid; place-items: center; padding: 24px; box-sizing: border-box; background: Canvas; color: CanvasText; }
      main { max-width: 22rem; text-align: center; }
      h1 { font-size: 1.25rem; margin: 0 0 8px; }
      p { margin: 0 0 20px; opacity: 0.7; }
      button { font: inherit; padding: 10px 20px; border-radius: 999px; border: 0; background: CanvasText; color: Canvas; }
    </style>
  </head>
  <body>
    <main>
      <h1>Connect to the internet</h1>
      <p>${escape(shell.name)} opens once online the first time. After that it works offline.</p>
      <button type="button" id="retry">Try again</button>
    </main>
    <script>
      const open = () => window.location.replace(${JSON.stringify(url).replace(/</g, '\\u003c')});
      document.getElementById('retry').addEventListener('click', open);
      window.addEventListener('online', open);
    </script>
  </body>
</html>
`;

export const indexPage = (shell: MobileAppConfig) => `<!doctype html>
<meta charset="utf-8" />
<title>${escape(shell.name)}</title>
<!-- Never shown: the shells load the live site (server.url). Capacitor needs a web folder with an index.html. -->
`;
