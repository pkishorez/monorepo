import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { usePwa } from '../public.ts';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('usePwa', () => {
  it('reports the version the server rendered into the head', () => {
    vi.stubGlobal('document', {
      querySelector: (selector: string) =>
        selector.includes('build-id')
          ? { getAttribute: () => 'from-dom' }
          : null,
    });
    const Probe = () => JSON.stringify(usePwa().version);
    expect(renderToString(createElement(Probe))).toBe(
      JSON.stringify({
        buildId: 'from-dom',
        builtAt: null,
        commit: null,
      }).replaceAll('"', '&quot;'),
    );
  });
});
