import { renderToString } from 'react-dom/server';
import { expect, it } from 'vitest';
import { GestureProvider, GestureZone } from '../../../gesture/index.ts';
import { usePullToRefresh } from '../index.ts';

function Probe() {
  const pull = usePullToRefresh({ onRefresh: () => {} });
  return <span>{pull.state}</span>;
}

it('draws on the server', () => {
  const html = renderToString(
    <GestureProvider>
      <GestureZone>
        <Probe />
      </GestureZone>
    </GestureProvider>,
  );
  expect(html).toContain('idle');
});
