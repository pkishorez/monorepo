import { StoreCheck, type AppUpdate } from '@kestack/web-platform/app-update';
import { Effect, Option } from 'effect';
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

const available = (check: NativeCheck) => {
  const app: AppUpdate['Service'] = appUpdateOver(Option.some(native(check)));
  if (app._tag !== 'Available') throw new Error(app.reason);
  return app;
};

describe('AppUpdate over the native plugin', () => {
  it('is Unavailable, with why, where there is no app', () => {
    expect(appUpdateOver(Option.none())._tag).toBe('Unavailable');
  });

  it('reads what the app is, with the plugins it was built with', async () => {
    const info = await Effect.runPromise(available({ state: 'UpToDate' }).info);
    expect(info.plugins).toEqual({ '@kestack/plugin-haptics': '1.0.0' });
  });

  it('turns the store’s answer into a StoreCheck', async () => {
    const check = (answer: NativeCheck) =>
      Effect.runPromise(available(answer).check);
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
      Effect.flip(available({ state: 'UpToDate' }).openStore),
    );
    expect(opened.why).toBe('No store here.');
  });
});
