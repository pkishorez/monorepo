export const within = (root: string, name: string) => {
  const parts: Array<string> = [];
  const given = name.startsWith('/') ? name : `${root}/${name}`;
  for (const part of given.split('/'))
    if (part === '..') parts.pop();
    else if (part !== '' && part !== '.') parts.push(part);
  const path = `/${parts.join('/')}`;
  return path === root || path.startsWith(`${root}/`) ? path : null;
};
