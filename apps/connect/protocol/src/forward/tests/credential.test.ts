import { describe, expect, it } from 'vitest';
import {
  type Credential,
  CREDENTIAL_MAX_AGE,
  readCredential,
  signCredential,
  verifyCredential,
} from '../index.js';

const AT = 1_765_000_000_000;

const credential: Credential = {
  user: 'ada',
  computer: 'c1',
  plugin: 'todos',
  at: AT,
};

describe("a Plugin's Credential", () => {
  it('names its User, Computer and Plugin, and is accepted with the Computer Key that signed it', async () => {
    const token = await signCredential('key', credential);
    expect(readCredential(token)).toEqual(credential);
    expect(await verifyCredential('key', token, AT + 1_000)).toEqual(
      credential,
    );
  });

  it('is refused with another Computer Key, once too old, or changed', async () => {
    const token = await signCredential('key', credential);
    expect(await verifyCredential('other', token, AT)).toBeNull();
    expect(
      await verifyCredential('key', token, AT + CREDENTIAL_MAX_AGE + 1),
    ).toBeNull();
    const forged = await signCredential('other', {
      ...credential,
      plugin: 'notes',
    });
    const [body] = forged.split('.');
    const [, signature] = token.split('.');
    expect(
      await verifyCredential('key', `${body}.${signature}`, AT),
    ).toBeNull();
    expect(await verifyCredential('key', 'nonsense', AT)).toBeNull();
  });
});
