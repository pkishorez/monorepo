import { verify } from '@kestack/auth-toolkit/server';
import { themeScript } from '@kestack/web-platform/theme/script';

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
