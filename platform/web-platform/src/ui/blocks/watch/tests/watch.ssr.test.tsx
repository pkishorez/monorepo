import { renderToString } from 'react-dom/server';
import { expect, it } from 'vitest';
import { Watch } from '../index.ts';

it('draws nothing on the server, and comes in the browser', () => {
  const html = renderToString(
    <Watch video={<video />} title="How tides work" onClose={() => {}} />,
  );
  expect(html).toBe('');
});
