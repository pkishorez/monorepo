import { describe, expect, it } from 'vitest';
import { servePages } from '../pages/serve.js';

const SHELL =
  '<!doctype html><html><head><title>x</title><meta name="apple-mobile-web-app-title" content="Account"></head><body><div id="root"></div></body></html>';

const MANIFEST = JSON.stringify({
  name: 'Account',
  short_name: 'Account',
  start_url: '/',
  icons: [{ src: '/icon-192.png', sizes: '192x192' }],
});

const serve = (name: string, logo?: string) =>
  servePages(
    {
      assets: {
        '/_shell.html': { type: 'text/html; charset=utf-8', body: SHELL },
        '/assets/app.js': { type: 'text/javascript', body: 'run()' },
        '/manifest.webmanifest': {
          type: 'application/manifest+json',
          body: MANIFEST,
        },
      },
    },
    { name, logo },
  );

const brandOf = (html: string) => {
  const found =
    /<script type="application\/json" id="auth-brand">(.*?)<\/script><\/head>/.exec(
      html,
    );
  return found ? JSON.parse(found[1]!) : undefined;
};

describe('the App Shell the Auth Worker answers', () => {
  it('carries the Brand in its head, with every header it had', async () => {
    const response = serve(
      'Acme',
      'https://acme.example/logo.svg',
    )(new Request('https://auth.acme.example/login?return_to=%2F'));
    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe('no-cache');
    expect(response.headers.get('content-security-policy')).toBe(
      "frame-ancestors 'none'",
    );
    expect(response.headers.get('x-frame-options')).toBe('DENY');
    expect(brandOf(await response.text())).toEqual({
      name: 'Acme',
      logo: 'https://acme.example/logo.svg',
      accent: null,
    });
  });

  it('keeps a Brand that looks like markup inside its script', async () => {
    const name = `</script><script>alert(1)</script> & $& $'`;
    const html = await serve(name)(
      new Request('https://auth.acme.example/'),
    ).text();
    expect(html).not.toContain('<script>alert(1)');
    expect(html.match(/<\/head>/g)).toHaveLength(1);
    expect(brandOf(html)?.name).toBe(name);
  });

  it('answers an asset as it is, without the Brand', async () => {
    const response = serve('Acme')(
      new Request('https://auth.acme.example/assets/app.js'),
    );
    expect(await response.text()).toBe('run()');
  });

  it('answers the App Shell itself, so the Service Worker can keep it', async () => {
    const response = serve('Acme')(
      new Request('https://auth.acme.example/_shell.html'),
    );
    expect(response.status).toBe(200);
    expect(brandOf(await response.text())?.name).toBe('Acme');
  });

  it('names an installed page for the Brand', async () => {
    const html = await serve('Acme & "Co"')(
      new Request('https://auth.acme.example/'),
    ).text();
    expect(html).toContain(
      '<meta name="apple-mobile-web-app-title" content="Acme &amp; &quot;Co&quot;">',
    );
    const manifest = await serve('Acme')(
      new Request('https://auth.acme.example/manifest.webmanifest'),
    ).json();
    expect(manifest).toMatchObject({
      name: 'Acme',
      short_name: 'Acme',
      start_url: '/',
    });
  });
});
