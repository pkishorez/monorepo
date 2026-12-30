import { Effect } from 'effect';
import { expect, it } from 'vitest';
import { runApart } from '../real/run.js';

const playwright = `data:text/javascript,${encodeURIComponent(`
  const page = {
    title: async () => 'Shop',
    click: async () => { throw new Error('no button'); },
  };
  export const chromium = {
    connect: async (endpoint) => ({
      contexts: () => [
        { cookies: async () => [], pages: () => [{}] },
        { cookies: async () => { throw new Error('closed') }, pages: () => [] },
        { cookies: async (url) => (url === 'http://one.invalid/' ? [{}] : []), pages: () => (endpoint === 'ws://empty' ? [] : [{}, page]) },
      ],
    }),
  };
`)}`;

const run = (code: string, endpoint = 'ws://shop') =>
  runApart({
    playwright,
    at: { engine: 'chromium', endpoint, window: 'http://one.invalid/' },
    code,
  });

const answer = (code: string) => Effect.runPromise(run(code));

const problem = (code: string, endpoint?: string) =>
  Effect.runPromise(
    Effect.map(Effect.flip(run(code, endpoint)), ({ message }) => message),
  );

it('answers what the code returns, from its own window while others open and close', async () => {
  expect(await answer('return await page.title()')).toBe('Shop');
  expect(await answer('return { a: 1 }')).toBe('{\n  "a": 1\n}');
  expect(await answer('')).toBe('undefined');
});

it('says what went wrong, a step that was not awaited too', async () => {
  expect(await problem('await page.click()')).toBe('no button');
  expect(await problem('page.click(); return 1')).toBe(
    'A step that was not awaited failed: no button',
  );
  expect(await problem('return 1', 'ws://empty')).toBe('It has no page open.');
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
