import { base64url, bytesOf, hmacKey } from './bytes.js';

export const pluginKey = async (
  computerKey: string,
  plugin: string,
): Promise<string> => {
  const signed = await crypto.subtle.sign(
    'HMAC',
    await hmacKey(computerKey, 'sign'),
    bytesOf(`plugin:${plugin}`),
  );
  return `${plugin}.${base64url(new Uint8Array(signed))}`;
};

export const callerOfKey = (key: string): string | null => {
  const at = key.indexOf('.');
  return at <= 0 ? null : key.slice(0, at);
};

export type Uses = ReadonlyArray<string> | '*';

export const mayReach = (caller: string, uses: Uses, plugin: string) =>
  caller === plugin || uses === '*' || uses.includes(plugin);
