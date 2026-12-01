export const normal = (path: string) => {
  const parts: Array<string> = [];
  for (const part of path.split('/')) {
    if (part === '' || part === '.') continue;
    if (part === '..') parts.pop();
    else parts.push(part);
  }
  return `/${parts.join('/')}`;
};

export const expand = (home: string, given: string) => {
  const path = given.trim();
  if (path === '' || path === '~') return home;
  if (path.startsWith('~/')) return normal(`${home}/${path.slice(2)}`);
  return normal(path.startsWith('/') ? path : `${home}/${path}`);
};

export const isInside = (root: string, path: string) =>
  path === root || path.startsWith(root === '/' ? '/' : `${root}/`);

export const joinPath = (folder: string, below: string) =>
  below === '' ? folder : normal(`${folder}/${below}`);

export const belowOf = (root: string, path: string) =>
  path === root ? '' : path.slice(root === '/' ? 1 : root.length + 1);

export const parentOf = (path: string) =>
  path.slice(0, path.lastIndexOf('/')) || '/';

export const nameOf = (path: string) => path.slice(path.lastIndexOf('/') + 1);
