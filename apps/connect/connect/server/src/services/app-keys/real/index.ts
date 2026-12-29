import { Effect, Layer, Redacted } from 'effect';
import { AppKeys } from '../contract/index.ts';
import type { AppStart } from '../contract/index.ts';

const encoder = new TextEncoder();

const base64Url = (bytes: ArrayBuffer) =>
  btoa(String.fromCharCode(...new Uint8Array(bytes)))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replaceAll('=', '');

const sameText = (given: string, expected: string) => {
  let differ = given.length ^ expected.length;
  for (let at = 0; at < expected.length; at++)
    differ |= given.charCodeAt(at) ^ expected.charCodeAt(at);
  return differ === 0;
};

const PASS = /^([a-z0-9][a-z0-9-]*)\.(\d+)\.[A-Za-z0-9_-]+$/;

export const secretAppKeysLayer = (secret: Redacted.Redacted<string>) =>
  Layer.effect(AppKeys)(
    Effect.gen(function* () {
      const signing = yield* Effect.promise(() =>
        crypto.subtle.importKey(
          'raw',
          encoder.encode(Redacted.value(secret)),
          { name: 'HMAC', hash: 'SHA-256' },
          false,
          ['sign'],
        ),
      );
      const signed = (...said: ReadonlyArray<string | number>) =>
        Effect.map(
          Effect.promise(() =>
            crypto.subtle.sign('HMAC', signing, encoder.encode(said.join(':'))),
          ),
          base64Url,
        );
      const pass = (start: AppStart) =>
        Effect.map(
          signed('pass', start.id, start.start),
          (mac) => `${start.id}.${start.start}.${mac}`,
        );
      return {
        pass,
        key: ({ id, start }) => signed('key', id, start),
        forChat: (chatId) => signed('chat', chatId),
        isPass: (start, given) =>
          Effect.map(pass(start), (expected) => sameText(given, expected)),
        claimedStart: (given) => {
          const found = PASS.exec(given);
          return found === null
            ? null
            : { id: found[1]!, start: Number(found[2]) };
        },
      };
    }),
  );
