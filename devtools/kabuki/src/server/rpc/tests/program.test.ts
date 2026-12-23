import { ConfigProvider, Effect } from 'effect';
import { describe, expect, it } from 'vitest';
import {
  isWithin,
  programEnv,
  readProgramEnv,
  sessionNameIn,
} from '../contract/index.ts';

const readFrom = (env: Record<string, string>) =>
  readProgramEnv.pipe(
    Effect.provideService(
      ConfigProvider.ConfigProvider,
      ConfigProvider.fromEnv({ env }),
    ),
  );

const wrongIn = (env: Record<string, string>) =>
  Effect.runPromise(Effect.flip(readFrom(env))).then(({ message }) => message);

const DIAL = {
  url: 'http://127.0.0.1:14400',
  instance: 'launcher-1.connect.main.shop',
  token: null,
};

describe('the env a program dials DevTools with', () => {
  it('reads back what DevTools wrote, with a token and without', async () => {
    for (const dial of [DIAL, { ...DIAL, token: 'a-token' }])
      expect(await Effect.runPromise(readFrom(programEnv(dial)))).toEqual(dial);
  });

  it('leaves the token out when DevTools has none', () => {
    expect(programEnv(DIAL)).toEqual({
      KABUKI_DEVTOOLS_URL: DIAL.url,
      KABUKI_DEVTOOLS_INSTANCE: DIAL.instance,
    });
  });

  it('is nothing at all when neither the address nor the Instance is set', async () => {
    expect(await Effect.runPromise(readFrom({ PATH: '/bin' }))).toBeNull();
  });

  it('names the variable that is missing or wrong', async () => {
    expect(await wrongIn({ KABUKI_DEVTOOLS_URL: DIAL.url })).toContain(
      'set both or neither',
    );
    expect(
      await wrongIn({ KABUKI_DEVTOOLS_INSTANCE: DIAL.instance }),
    ).toContain('set both or neither');
    expect(
      await wrongIn({ ...programEnv(DIAL), KABUKI_DEVTOOLS_URL: '14400' }),
    ).toContain('KABUKI_DEVTOOLS_URL must be an http or https address');
    expect(
      await wrongIn({
        ...programEnv(DIAL),
        KABUKI_DEVTOOLS_INSTANCE: 'launcher 1',
      }),
    ).toContain('KABUKI_DEVTOOLS_INSTANCE must be names between dots');
  });
});

describe('where a Kabuki Session runs', () => {
  it('is within its Instance and every place that holds it, by whole names', () => {
    const name = sessionNameIn(DIAL.instance, 'connect-server');
    expect(name).toBe('connect-server.launcher-1.connect.main.shop');
    expect(isWithin(name, DIAL.instance)).toBe(true);
    expect(isWithin(name, 'connect.main.shop')).toBe(true);
    expect(isWithin(name, name)).toBe(true);
    expect(isWithin(name, '1.connect.main.shop')).toBe(false);
    expect(isWithin(name, 'connect.main')).toBe(false);
  });
});
