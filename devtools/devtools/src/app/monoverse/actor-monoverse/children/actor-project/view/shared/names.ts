export const withoutScope = (name: string): string =>
  name.replace(/^@[^/]+\//, '');
