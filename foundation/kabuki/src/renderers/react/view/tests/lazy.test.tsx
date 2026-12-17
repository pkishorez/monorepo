import { prerender } from 'react-dom/static';
import { describe, expect, it } from 'vitest';
import type { AnyLazyView } from '../../../../shared/app/index.ts';
import { Ticker } from '../../../tests/fixture/actors.ts';
import { views } from '../../tests/views.tsx';
import { appOf } from '../index.ts';
import { View } from '../public.ts';

const lazyTicker = () =>
  View.lazy(Ticker, () => import('../../tests/ticker.tsx'), { id: 'ticker' });

const html = async (node: React.ReactNode) =>
  new Response((await prerender(node)).prelude).text();

describe('a lazy View drawn with `prerender`', () => {
  it('is waited for, and told of', async () => {
    const App = appOf(views.page(lazyTicker()));
    const used = new Set<AnyLazyView>();
    const served = await html(<App onLazyView={(view) => used.add(view)} />);
    expect(served).toContain('<output>0</output>');
    expect([...used].map((view) => view.id)).toEqual(['ticker']);
  });

  it('is the root View too', async () => {
    const App = View.app(lazyTicker());
    expect(await html(<App />)).toContain('<output>0</output>');
  });
});
