export const endingWith = <A extends { readonly id: string }>(
  listed: ReadonlyArray<A>,
  given: string,
): ReadonlyArray<A> => {
  const exact = listed.find(({ id }) => id === given);
  return exact ? [exact] : listed.filter(({ id }) => id.endsWith(`/${given}`));
};
