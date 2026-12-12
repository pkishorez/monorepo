import path from 'node:path';

const LAZY =
  /View\.lazy\(\s*[\w$.]+\s*,\s*\(\)\s*=>\s*import\(\s*(['"`])([^'"`]+)\1\s*\)\s*\)/g;

export const mentionsLazy = (code: string) => code.includes('View.lazy');

export const withIds = async (
  code: string,
  root: string,
  resolve: (specifier: string) => Promise<string | undefined>,
): Promise<string | undefined> => {
  const found = [...code.matchAll(LAZY)];
  if (found.length === 0) return undefined;
  let out = '';
  let at = 0;
  for (const match of found) {
    const resolved = await resolve(match[2]!);
    if (!resolved) continue;
    const id = path
      .relative(root, resolved.split('?')[0]!)
      .split(path.sep)
      .join('/');
    const end = match.index + match[0].length - 1;
    out += `${code.slice(at, end)}, { id: ${JSON.stringify(id)} })`;
    at = end + 1;
  }
  return at === 0 ? undefined : out + code.slice(at);
};
