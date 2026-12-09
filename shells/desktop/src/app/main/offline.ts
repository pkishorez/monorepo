/*
 * The one page of the desktop shell's own, shown when the site cannot be
 * reached and its service worker has nothing yet: the first launch
 * without a network. It opens the site again once back online.
 */

const escape = (text: string) =>
  text.replace(
    /[&<>"']/g,
    (char) =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[
        char
      ]!,
  );

/** The offline page for the app `name` on the site `url`, as a data URL. */
export const offlinePage = (name: string, url: string) => {
  const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <title>${escape(name)}</title>
    <style>
      :root { color-scheme: light dark; font: 15px/1.5 system-ui, sans-serif; }
      body { margin: 0; min-height: 100vh; display: grid; place-items: center; padding: 24px; box-sizing: border-box; background: Canvas; color: CanvasText; -webkit-app-region: drag; }
      main { max-width: 22rem; text-align: center; }
      h1 { font-size: 1.2rem; margin: 0 0 8px; }
      p { margin: 0 0 20px; opacity: 0.7; }
      button { -webkit-app-region: no-drag; font: inherit; padding: 8px 18px; border-radius: 999px; border: 0; background: CanvasText; color: Canvas; cursor: pointer; }
    </style>
  </head>
  <body>
    <main>
      <h1>Connect to the internet</h1>
      <p>${escape(name)} opens once online the first time. After that it works offline.</p>
      <button type="button" id="retry">Try again</button>
    </main>
    <script>
      const open = () => window.location.replace(${JSON.stringify(url).replace(/</g, '\\u003c')});
      document.getElementById('retry').addEventListener('click', open);
      window.addEventListener('online', open);
    </script>
  </body>
</html>`;
  return `data:text/html;charset=utf-8,${encodeURIComponent(html)}`;
};
