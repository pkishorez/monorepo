import { describe, expect, it } from 'vitest';
import { PluginError } from '../../../contract/index.ts';
import { AuthSessionWeb } from '../page.ts';

describe('AuthSessionWeb', () => {
  it('has no sign-in sheet', async () => {
    expect(await new AuthSessionWeb().support()).toEqual({ available: false });
  });

  it('rejects open with Unsupported', async () => {
    const error = await new AuthSessionWeb()
      .open({ url: 'https://auth.test/start', scheme: 'app.test' })
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(PluginError);
    expect(error).toMatchObject({ code: 'Unsupported' });
  });
});
