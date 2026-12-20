import { Effect, Exit } from 'effect';
import { describe, expect, it } from 'vitest';
import { type AccountsPlugin, PluginError } from '../../contract/index.ts';
import { sheetOver } from '../sheet.ts';

const plugin = (open: AccountsPlugin['open']): AccountsPlugin => ({
  app: () =>
    Promise.resolve({
      scheme: 'app.example.notes',
      name: 'Notes',
      version: '1.0',
    }),
  open,
});

describe('the sign-in window as the toolkit’s sheet', () => {
  it('ends on the URL the window ends on', async () => {
    const sheet = sheetOver(
      plugin(({ scheme }) =>
        Promise.resolve({ url: `${scheme}://signed-in?code=c` }),
      ),
      'app.example.notes',
    );
    expect(sheet.scheme).toBe('app.example.notes');
    await expect(Effect.runPromise(sheet.available)).resolves.toBe(true);
    await expect(
      Effect.runPromise(
        sheet.open('https://auth.test/start', 'app.example.notes'),
      ),
    ).resolves.toBe('app.example.notes://signed-in?code=c');
  });

  it('fails Cancelled when the person closes it, Failed for anything else', async () => {
    const closed = sheetOver(
      plugin(() => Promise.reject(new PluginError('Cancelled', 'closed'))),
      'app.example.notes',
    );
    const broken = sheetOver(
      plugin(() => Promise.reject(new Error('no browser'))),
      'app.example.notes',
    );
    expect(
      await Effect.runPromiseExit(
        closed.open('https://a', 'app.example.notes'),
      ),
    ).toEqual(Exit.fail('Cancelled'));
    expect(
      await Effect.runPromiseExit(
        broken.open('https://a', 'app.example.notes'),
      ),
    ).toEqual(Exit.fail('Failed'));
  });
});
