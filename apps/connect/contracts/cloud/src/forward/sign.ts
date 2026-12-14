import { base64url, bytesOf, fromBase64url, hmacKey } from './bytes.js';

export const FORWARD_HEADER = 'ke-connect-forward';

export const FORWARD_MAX_AGE = 60_000;

export interface Forward {
  readonly method: string;
  readonly plugin: string;
  readonly computer: string;
  readonly path: string;
}

const signed = (forward: Forward, at: number) =>
  bytesOf(
    [
      forward.method.toUpperCase(),
      forward.plugin,
      forward.computer,
      forward.path,
      String(at),
    ].join('\n'),
  );

export const signForward = async (
  computerKey: string,
  forward: Forward,
  at: number,
): Promise<string> => {
  const signature = await crypto.subtle.sign(
    'HMAC',
    await hmacKey(computerKey, 'sign'),
    signed(forward, at),
  );
  return `${at}.${base64url(new Uint8Array(signature))}`;
};

const SIGNATURE = /^(\d{1,16})\.([A-Za-z0-9_-]{43})$/;

export const verifyForward = async (
  computerKey: string,
  forward: Forward,
  header: string | null | undefined,
  now: number,
  maxAge: number = FORWARD_MAX_AGE,
): Promise<boolean> => {
  const found = SIGNATURE.exec(header ?? '');
  if (found === null) return false;
  const at = Number(found[1]);
  const signature = fromBase64url(found[2]!);
  if (signature === null || Math.abs(now - at) > maxAge) return false;
  return crypto.subtle.verify(
    'HMAC',
    await hmacKey(computerKey, 'verify'),
    new Uint8Array(signature),
    signed(forward, at),
  );
};

export const RESTART_PATH = '/restart';

export const UI_PATH = '/ui';

export const HEALTH = '/health';

export const forwardPath = (plugin: string, rest: string) =>
  `/plugins/${plugin}${rest.startsWith('/') ? rest : `/${rest}`}`;
