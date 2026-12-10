import { Option, Schema } from 'effect';
import { PluginName } from '../shared/index.js';
import { base64url, bytesOf, fromBase64url, hmacKey } from './bytes.js';

export const CREDENTIAL_MAX_AGE = 10 * 60_000;

export const Credential = Schema.Struct({
  user: Schema.NonEmptyString,
  computer: Schema.NonEmptyString,
  plugin: PluginName,
  at: Schema.Finite,
});
export type Credential = typeof Credential.Type;

const CredentialJson = Schema.fromJsonString(Credential);

const signed = (body: string) => bytesOf(`credential\n${body}`);

const TOKEN = /^([A-Za-z0-9_-]+)\.([A-Za-z0-9_-]{43})$/;

export const signCredential = async (
  computerKey: string,
  credential: Credential,
): Promise<string> => {
  const body = base64url(
    bytesOf(Schema.encodeSync(CredentialJson)(credential)),
  );
  const signature = await crypto.subtle.sign(
    'HMAC',
    await hmacKey(computerKey, 'sign'),
    signed(body),
  );
  return `${body}.${base64url(new Uint8Array(signature))}`;
};

export const readCredential = (token: string): Credential | null => {
  const found = TOKEN.exec(token);
  const body = found === null ? null : fromBase64url(found[1]!);
  return body === null
    ? null
    : Option.getOrNull(
        Schema.decodeUnknownOption(CredentialJson)(
          new TextDecoder().decode(body),
        ),
      );
};

export const verifyCredential = async (
  computerKey: string,
  token: string,
  now: number,
  maxAge: number = CREDENTIAL_MAX_AGE,
): Promise<Credential | null> => {
  const found = TOKEN.exec(token);
  const credential = readCredential(token);
  const signature = found === null ? null : fromBase64url(found[2]!);
  if (
    found === null ||
    credential === null ||
    signature === null ||
    Math.abs(now - credential.at) > maxAge
  )
    return null;
  const valid = await crypto.subtle.verify(
    'HMAC',
    await hmacKey(computerKey, 'verify'),
    new Uint8Array(signature),
    signed(found[1]!),
  );
  return valid ? credential : null;
};
