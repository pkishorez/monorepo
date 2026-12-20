export const freeId = (name: string, taken: ReadonlyArray<string>) => {
  const slug =
    name
      .toLowerCase()
      .replaceAll(/[^a-z0-9]+/g, '-')
      .replaceAll(/^-|-$/g, '') || 'app';
  let id = slug;
  for (let next = 2; taken.includes(id); next++) id = `${slug}-${next}`;
  return id;
};
