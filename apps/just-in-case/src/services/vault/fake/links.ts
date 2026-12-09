const slug = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

export const linkFor = (from: string, to: string, taken: number) => {
  const base = `${slug(from) || 'someone'}-to-${slug(to) || 'someone'}`;
  return taken === 0 ? base : `${base}-${taken + 1}`;
};
