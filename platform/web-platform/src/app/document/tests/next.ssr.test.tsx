import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { document } from '../next.tsx';

const theme = { Script: () => null };

describe('document() on the next Start', () => {
  it('gives the Document and the around to spread into Start.app', () => {
    const parts = document({ theme });
    expect(typeof parts.document).toBe('function');
    expect(typeof parts.around).toBe('function');
  });

  it('puts the app’s own around inside the PWA, beside its prompts', () => {
    const { around } = document({
      theme,
      around: (app) => <main>{app}</main>,
    });
    const html = renderToStaticMarkup(around(<p>app</p>));
    expect(html.startsWith('<main><p>app</p></main>')).toBe(true);
    expect(html).toContain('data-slot="toast-region"');
  });
});
