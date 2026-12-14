import { describe, expect, it } from 'vitest';
import { app } from '../next.ts';

const names = (options: Parameters<typeof app>[0]) =>
  app(options).map((plugin) => plugin.name);

describe('app() on the next Start', () => {
  it('is Tailwind, React, Start with its PWA, and the Web Platform for the server', () => {
    const plugins = names({ name: 'App' });
    expect(plugins).toContain('@kestack/kabuki/start');
    expect(plugins).toContain('@kestack/kabuki:pwa-build');
    expect(plugins).not.toContain('@kestack/kabuki:pwa-off');
    expect(plugins).toContain('@kestack/web-platform:app');
    expect(plugins).toContain('@kestack/web-platform:source');
    expect(plugins).toContain('@kestack/web-platform:devtools');
  });

  it('is no PWA with pwa: false, and no devtools with devtools: false', () => {
    const plugins = names({ name: 'App', pwa: false, devtools: false });
    expect(
      plugins.filter((name) => name.startsWith('@kestack/kabuki:pwa-')),
    ).toEqual(['@kestack/kabuki:pwa-off']);
    expect(plugins).not.toContain('@kestack/web-platform:devtools');
  });
});
