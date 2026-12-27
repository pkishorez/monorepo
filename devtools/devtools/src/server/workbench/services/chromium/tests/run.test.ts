import { Effect } from 'effect';
import { expect, it } from 'vitest';
import { runApart } from '../real/run.js';

const playwright = `data:text/javascript,${encodeURIComponent(`
  const page = {
    context: () => ({ newCDPSession: async () => ({
      send: async () => ({ targetInfo: { targetId: 'one' } }),
      detach: async () => {},
    }) }),
    title: async () => 'Shop',
    click: async () => { throw new Error('no button'); },
  };
  export const chromium = {
    connectOverCDP: async () => ({ contexts: () => [{ pages: () => [page] }] }),
  };
`)}`;

const run = (code: string, target = 'one') =>
  runApart({
    playwright,
    at: { endpoint: 'http://127.0.0.1:1', target },
    code,
  });

const answer = (code: string) => Effect.runPromise(run(code));

const problem = (code: string, target?: string) =>
  Effect.runPromise(
    Effect.map(Effect.flip(run(code, target)), ({ message }) => message),
  );

it('answers what the code returns', async () => {
  expect(await answer('return await page.title()')).toBe('Shop');
  expect(await answer('return { a: 1 }')).toBe('{\n  "a": 1\n}');
  expect(await answer('')).toBe('undefined');
});

it('says what went wrong, a step that was not awaited too', async () => {
  expect(await problem('await page.click()')).toBe('no button');
  expect(await problem('page.click(); return 1')).toBe(
    'A step that was not awaited failed: no button',
  );
  expect(await problem('return 1', 'other')).toBe('Its page was closed.');
  expect(await problem('return (')).toContain('Unexpected token');
});

it('outlives code that throws late or ends its process', async () => {
  expect(
    await problem(
      'setTimeout(() => { throw new Error("late") }); await new Promise(() => {})',
    ),
  ).toBe('A step that was not awaited failed: late');
  expect(await problem('process.exit()')).toBe(
    'The code ended its own process.',
  );
});

it('ends code that never does', async () => {
  const ran = await Effect.runPromise(
    Effect.timeoutOption(run('while (true) {}'), '1 second'),
  );
  expect(ran._tag).toBe('None');
});
