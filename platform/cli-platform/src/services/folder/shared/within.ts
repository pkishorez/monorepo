import { resolve, sep } from 'node:path';

export const within = (root: string, name: string) => {
  const path = resolve(root, name);
  return path === root || path.startsWith(`${root}${sep}`) ? path : null;
};
