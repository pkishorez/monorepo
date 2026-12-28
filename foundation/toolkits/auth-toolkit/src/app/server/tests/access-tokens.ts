import { SignJWT, exportJWK, generateKeyPair } from 'jose';
import { expect, vi } from 'vitest';

const ISSUER = 'https://auth.example.com/api/auth';

export const accessTokens = async (resource: string) => {
  const { privateKey, publicKey } = await generateKeyPair('EdDSA');
  const jwks = { keys: [{ ...(await exportJWK(publicKey)), kid: 'k1' }] };
  return {
    stubKeys: () =>
      vi.stubGlobal(
        'fetch',
        vi.fn(async (input: RequestInfo | URL) => {
          expect(String(input)).toBe(`${ISSUER}/jwks`);
          return Response.json(jwks);
        }),
      ),
    mint: (
      scope: string,
      { audience = resource, key = privateKey }: MintOptions = {},
    ) =>
      new SignJWT({
        scope,
        client_id: 'https://linear.app/client.json',
        email: 'ada@example.com',
        name: 'Ada',
      })
        .setProtectedHeader({ alg: 'EdDSA', kid: 'k1' })
        .setIssuer(ISSUER)
        .setAudience(audience)
        .setSubject('u1')
        .setIssuedAt()
        .setExpirationTime('5m')
        .sign(key),
  };
};

interface MintOptions {
  readonly audience?: string;
  readonly key?: CryptoKey;
}
