export function walk(
  segments: ReadonlyArray<string>,
  query: string,
  home: string | null,
): { readonly segments: ReadonlyArray<string>; readonly query: string } | null {
  if (!query.includes('/')) return null;
  let rest: string;
  let from: Array<string>;
  if (query.startsWith('~/')) {
    rest = query.slice(2);
    from = [];
  } else if (query.startsWith('/')) {
    if (home === null || !(query === home || query.startsWith(`${home}/`)))
      return null;
    rest = query.slice(home.length + 1);
    from = [];
  } else {
    rest = query;
    from = [...segments];
  }
  const parts = rest.split('/');
  const left = parts.pop() ?? '';
  for (const part of parts) {
    if (part === '' || part === '.') continue;
    if (part === '..') from.pop();
    else from.push(part);
  }
  return { segments: from, query: left };
}
