import { normalizeEmail, type User } from '../../shared/index.js';

export const FAKE_DOMAIN = 'kestack.test';

export const isFakeEmail = (email: string): boolean =>
  normalizeEmail(email).endsWith(`@${FAKE_DOMAIN}`);

const STORED_PREFIX = 'local.';

const toBase64Url = (text: string): string =>
  btoa(String.fromCharCode(...new TextEncoder().encode(text)))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');

const fromBase64Url = (encoded: string): string => {
  const base64 = encoded.replace(/-/g, '+').replace(/_/g, '/');
  const binary = atob(base64);
  return new TextDecoder().decode(
    Uint8Array.from(binary, (char) => char.charCodeAt(0)),
  );
};

const isUser = (value: unknown): value is User =>
  typeof value === 'object' &&
  value !== null &&
  typeof (value as User).id === 'string' &&
  typeof (value as User).email === 'string' &&
  typeof (value as User).name === 'string';

export const fakeToken = {
  make: (user: User, signIn?: number): string =>
    `${STORED_PREFIX}${toBase64Url(
      JSON.stringify({
        id: user.id,
        email: user.email,
        name: user.name,
        signIn,
      }),
    )}`,
  read: (token: string): User | null => {
    if (!token.startsWith(STORED_PREFIX)) return null;
    try {
      const value: unknown = JSON.parse(
        fromBase64Url(token.slice(STORED_PREFIX.length)),
      );
      return isUser(value)
        ? { id: value.id, email: value.email, name: value.name }
        : null;
    } catch {
      return null;
    }
  },
};

export const fakeUser = (input: {
  readonly email: string;
  readonly name?: string | undefined;
}): User | null => {
  if (!isFakeEmail(input.email)) return null;
  const email = normalizeEmail(input.email);
  return {
    id: `local_${toBase64Url(email)}`,
    email,
    name: input.name?.trim() || email.split('@')[0] || email,
  };
};
