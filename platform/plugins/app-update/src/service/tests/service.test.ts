import { StoreCheck } from '@kestack/web-platform/app-update';
import { Effect } from 'effect';
import { describe, expect, it } from 'vitest';
import type { AppUpdatePlugin, NativeCheck } from '../../contract/index.ts';
import { appUpdateOver } from '../service.ts';

const native = (check: NativeCheck): AppUpdatePlugin => ({
  info: () =>
    Promise.resolve({
      version: '1.2.0',
      build: '7',
      channel: 'Store',
      plugins: { '@kestack/plugin-haptics': '1.0.0' },
    }),
  check: () => Promise.resolve(check),
  openStore: () => Promise.reject(new Error('No store here.')),
});

describe('AppUpdate over the native plugin', () => {
  it('is unavailable with no native app: the store check says NotFromStore', async () => {
    const none = appUpdateOver(null);
    expect(none.available).toBe(false);
    expect(await Effect.runPromise(none.check)).toEqual(
      StoreCheck.NotFromStore(),
    );
    expect((await Effect.runPromise(Effect.result(none.info)))._tag).toBe(
      'Failure',
    );
  });

  it('reads what the app is, with the plugins it was built with', async () => {
    const info = await Effect.runPromise(
      appUpdateOver(native({ state: 'UpToDate' })).info,
    );
    expect(info.plugins).toEqual({ '@kestack/plugin-haptics': '1.0.0' });
  });

  it('turns the store’s answer into a StoreCheck', async () => {
    const check = (answer: NativeCheck) =>
      Effect.runPromise(appUpdateOver(native(answer)).check);
    expect(await check({ state: 'UpdateAvailable', version: '1.3.0' })).toEqual(
      StoreCheck.UpdateAvailable({ version: '1.3.0' }),
    );
    expect(await check({ state: 'UpToDate' })).toEqual(StoreCheck.UpToDate());
    expect(await check({ state: 'NotFromStore' })).toEqual(
      StoreCheck.NotFromStore(),
    );
  });

  it('keeps the app’s own words when the store does not open', async () => {
    const opened = await Effect.runPromise(
      Effect.flip(appUpdateOver(native({ state: 'UpToDate' })).openStore),
    );
    expect(opened.why).toBe('No store here.');
  });
});
