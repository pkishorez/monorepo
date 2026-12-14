import { Option, Schema } from 'effect';
import { PluginName } from '@kestack/connect-plugin-contract/shared';
import { base64url, bytesOf, fromBase64url, hmacKey } from './bytes.js';

export const CREDENTIAL_MAX_AGE = 10 * 60_000;

export const CHAT_CREDENTIAL_MAX_AGE = 30 * 60_000;

export const Credential = Schema.Struct({
  user: Schema.NonEmptyString,
  computer: Schema.NonEmptyString,
  plugin: PluginName,
  at: Schema.Finite,
});
export type Credential = typeof Credential.Type;

export const ChatCredential = Schema.Struct({
  user: Schema.NonEmptyString,
  computer: Schema.NonEmptyString,
  plugin: PluginName,
  target: Schema.NonEmptyString,
  at: Schema.Finite,
});
export type ChatCredential = typeof ChatCredential.Type;

const TOKEN = /^([A-Za-z0-9_-]+)\.([A-Za-z0-9_-]{43})$/;

const tokens = <A extends { readonly at: number }>(
  kind: string,
  schema: Schema.Codec<A, A>,
  defaultMaxAge: number,
) => {
  const json = Schema.fromJsonString(schema);
  const signed = (body: string) => bytesOf(`${kind}\n${body}`);
  const read = (token: string): A | null => {
    const found = TOKEN.exec(token);
    const body = found === null ? null : fromBase64url(found[1]!);
    return body === null
      ? null
      : Option.getOrNull(
          Schema.decodeUnknownOption(json)(new TextDecoder().decode(body)),
        );
  };
  const sign = async (computerKey: string, value: A): Promise<string> => {
    const body = base64url(bytesOf(Schema.encodeSync(json)(value)));
    const signature = await crypto.subtle.sign(
      'HMAC',
      await hmacKey(computerKey, 'sign'),
      signed(body),
    );
    return `${body}.${base64url(new Uint8Array(signature))}`;
  };
  const verify = async (
    computerKey: string,
    token: string,
    now: number,
    maxAge: number = defaultMaxAge,
  ): Promise<A | null> => {
    const found = TOKEN.exec(token);
    const value = read(token);
    const signature = found === null ? null : fromBase64url(found[2]!);
    if (
      found === null ||
      value === null ||
      signature === null ||
      Math.abs(now - value.at) > maxAge
    )
      return null;
    const valid = await crypto.subtle.verify(
      'HMAC',
      await hmacKey(computerKey, 'verify'),
      new Uint8Array(signature),
      signed(found[1]!),
    );
    return valid ? value : null;
  };
  return { read, sign, verify };
};

const plugin = tokens('credential', Credential, CREDENTIAL_MAX_AGE);

const chat = tokens('chat-credential', ChatCredential, CHAT_CREDENTIAL_MAX_AGE);

export const signCredential = plugin.sign;
export const readCredential = plugin.read;
export const verifyCredential = plugin.verify;

export const signChatCredential = chat.sign;
export const readChatCredential = chat.read;
export const verifyChatCredential = chat.verify;
