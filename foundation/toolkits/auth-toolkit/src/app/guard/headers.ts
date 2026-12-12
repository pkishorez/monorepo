export const EXPECT_USER = 'expect-user';

export const bearerToken = (
  headers: Pick<globalThis.Headers, 'get'>,
): string | null => {
  const header = headers.get('authorization');
  const match = header ? /^bearer\s+(\S+)$/i.exec(header) : null;
  return match?.[1] ?? null;
};
