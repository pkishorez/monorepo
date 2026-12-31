export const slug = (name: string): string => {
  const made = name
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  if (made === '')
    throw new Error(
      `[@kestack/kabuki] ${JSON.stringify(name)} has no letter or digit to make its id from`,
    );
  return made;
};
