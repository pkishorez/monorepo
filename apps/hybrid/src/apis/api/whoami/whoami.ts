import { verify } from '@kestack/auth-toolkit/server';
import { themeScript } from '@kestack/web-platform/theme/script';

/*
 * `/whoami`: a tiny page saying who the Auth Worker's cookie belongs to,
 * for the Auth page to show in an iframe. It is served from the API
 * Worker's own origin, so it shows that the cookie, on the shared domain,
 * signs in every origin under it with nothing passed between them. It
 * shows the theme the Auth page shows, through web-platform's theme
 * script, which follows the page it is framed in.
 */

const THEME = themeScript({ defaultTheme: 'dark' });

const escape = (text: string) =>
  text.replace(/[&<>"']/g, (character) => `&#${character.charCodeAt(0)};`);

const page = (origin: string, said: string) => `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Who am I</title>
<script>${THEME}</script>
<style>
  :root { font: 15px/1.5 system-ui, sans-serif; }
  body { margin: 0; padding: 16px; }
  small { opacity: 0.6; }
</style>
<p><small>${escape(origin)} sees</small><br>${said}</p>
</html>`;

/** The page, for whoever `request`'s cookie names, asking the Auth Worker at `authUrl`. */
export const whoami = async (request: Request, authUrl: string) => {
  const principal = await verify(request, { url: authUrl }).catch(
    () => undefined,
  );
  const said =
    principal === undefined
      ? 'nobody: the Auth Worker could not be reached'
      : principal === null
        ? '<strong>Signed out</strong>'
        : `<strong>${escape(principal.user.name)}</strong> · ${escape(principal.user.email)}`;
  return new Response(page(new URL(request.url).origin, said), {
    headers: {
      'content-type': 'text/html; charset=utf-8',
      'cache-control': 'no-store',
    },
  });
};
