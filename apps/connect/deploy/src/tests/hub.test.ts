import { describe, expect, it } from 'vitest';
import { hubOver } from '../hub.ts';

const files: Record<string, string> = {
  '/index.html': 'Home',
  '/_shell.html': 'Shell',
  '/assets/app.js': 'code',
};

const autoTrailingSlash = {
  fetch: async (request: Request) => {
    const { pathname } = new URL(request.url);
    if (pathname.endsWith('.html') && pathname in files)
      return new Response(null, {
        status: 307,
        headers: { location: pathname.slice(0, -'.html'.length) || '/' },
      });
    const file =
      files[pathname] ??
      files[`${pathname}.html`] ??
      files[`${pathname.replace(/\/$/, '')}/index.html`];
    return file === undefined
      ? new Response('Not found', { status: 404 })
      : new Response(file);
  },
} as unknown as Fetcher;

const ask = (path: string) =>
  hubOver(autoTrailingSlash)(
    new Request(`https://connect.test${path}`, {
      headers: { accept: 'text/html' },
    }),
  );

describe('the Hub over the Static Assets', () => {
  it('answers the Shell, never Home, where Cloud asks for it', async () => {
    const shell = await ask('/_shell.html');
    expect(shell.status).toBe(200);
    expect(await shell.text()).toBe('Shell');
  });

  it('answers a page with no file with the Shell, and a file as it is', async () => {
    expect(await (await ask('/computers/a')).text()).toBe('Shell');
    expect(await (await ask('/')).text()).toBe('Home');
    expect(await (await ask('/assets/app.js')).text()).toBe('code');
  });
});
