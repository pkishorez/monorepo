const bytesOf = (text: string) => new TextEncoder().encode(text);

const base64url = (bytes: Uint8Array) =>
  btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');

export const pluginKey = async (
  computerKey: string,
  plugin: string,
): Promise<string> => {
  const secret = await crypto.subtle.importKey(
    'raw',
    bytesOf(computerKey),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const signed = await crypto.subtle.sign(
    'HMAC',
    secret,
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
