import { describe, expect, it } from 'vitest';
import {
  CHAT_CREDENTIAL_MAX_AGE,
  type ChatCredential,
  readChatCredential,
  signChatCredential,
  verifyChatCredential,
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

describe('a Chat credential', () => {
  const chat: ChatCredential = {
    user: 'ada',
    computer: 'c1',
    plugin: 'todos',
    target: 'c2',
    at: AT,
  };

  it("names its User, its Chat's Computer, the Plugin and the Target", async () => {
    const token = await signChatCredential('key', chat);
    expect(readChatCredential(token)).toEqual(chat);
    expect(await verifyChatCredential('key', token, AT + 1_000)).toEqual(chat);
    expect(
      await verifyChatCredential(
        'key',
        token,
        AT + CHAT_CREDENTIAL_MAX_AGE + 1,
      ),
    ).toBeNull();
  });

  it("is never taken for a Plugin's Credential, nor one for it", async () => {
    const asChat = await signChatCredential('key', chat);
    expect(await verifyCredential('key', asChat, AT)).toBeNull();
    const asPlugin = await signCredential('key', credential);
    expect(await verifyChatCredential('key', asPlugin, AT)).toBeNull();
  });
});
