import { describe, expect, it } from 'vitest';
import { memory } from '../database/memory.js';
import { signInForTests } from '../testing.js';
import { makeWith, whoIs } from './fixture.js';

const make = makeWith(memory);
const onThisMachine = {
  url: 'http://auth.kestack.localhost:4100',
  cookieDomain: '.kestack.localhost',
};

describe('signInForTests', () => {
  it('signs a User in, and the Auth Worker reads them from its cookies', async () => {
    const worker = make(onThisMachine);
    const ada = await signInForTests(worker, {
      email: 'ada@kestack.dev',
      name: 'Ada',
    });

    expect(await whoIs(worker, ada.header)).toBe('ada@kestack.dev');
    expect(ada.cookies.map(({ domain }) => domain)).toEqual([
      '.kestack.localhost',
      '.kestack.localhost',
    ]);
  });

  it('keeps one User across sign-ins', async () => {
    const worker = make(onThisMachine);
    const user = { email: 'ada@kestack.dev', name: 'Ada' };
    const first = await signInForTests(worker, user);
    const second = await signInForTests(worker, user);

    expect(second.userId).toBe(first.userId);
    expect(second.header).not.toBe(first.header);
  });

  it('refuses an Auth Worker that is not on this machine', async () => {
    await expect(
      signInForTests(make(), { email: 'ada@kestack.dev', name: 'Ada' }),
    ).rejects.toThrow('not this machine');
  });
});
