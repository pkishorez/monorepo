import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { document } from '../document.tsx';

const theme = { Script: () => null };

describe('document()', () => {
  it('puts the app’s own around inside the PWA, beside its prompts', () => {
    const { around } = document({
      theme,
      around: (app) => <main>{app}</main>,
      prompts: { update: 'prompt' },
    });
    const html = renderToStaticMarkup(around(<p>app</p>));
    expect(html.startsWith('<main><p>app</p></main>')).toBe(true);
    expect(html).toContain('data-slot="toast-region"');
  });

  it('draws no update prompt unless the app asks for one', () => {
    const { around } = document({ theme });
    const html = renderToStaticMarkup(around(<p>app</p>));
    expect(html).not.toContain('data-slot="toast-region"');
  });
});
