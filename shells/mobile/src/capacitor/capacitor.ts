import type { ShellConfig } from '@kestack/web-platform/shell/config';

/*
 * What Capacitor needs to make the iOS and Android shells, from the app's
 * one shell config. The shells load the live site, as a browser does
 * (ADR 0019): the same origin, cookies and service worker everywhere.
 * Capacitor still wants a web folder with an `index.html`; it holds the
 * one page of the shell's own, shown when the first launch finds no
 * network.
 */

/** Where the shell's own pages go, beside the app's `package.json`. */
export const WEB_DIR = '.shell/mobile';

/** The `capacitor.config.json` for `shell`, loading `url`. */
export const capacitorConfig = (shell: ShellConfig, url: string) => ({
  appId: shell.id,
  appName: shell.name,
  webDir: WEB_DIR,
  server: { url, errorPath: 'offline.html' },
  // iOS runs a web view's service worker only on its App-Bound Domains,
  // and then lets it navigate only there.
  ios: { limitsNavigationsToAppBoundDomains: true },
});

const escape = (text: string) =>
  text.replace(
    /[&<>"']/g,
    (char) =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[
        char
      ]!,
  );

/** The page shown when the first launch finds no network: it opens the site once back online. */
export const offlinePage = (shell: ShellConfig, url: string) => `<!doctype html>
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

/** Capacitor's required `index.html`: never shown, as the shells load the live site. */
export const indexPage = (shell: ShellConfig) => `<!doctype html>
<meta charset="utf-8" />
<title>${escape(shell.name)}</title>
<!-- Never shown: the shells load the live site (server.url). Capacitor needs a web folder with an index.html. -->
`;
