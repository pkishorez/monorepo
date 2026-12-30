export const isCard = ({
  model: { isSmall, hasFakes },
}: {
  readonly model: { readonly isSmall: boolean; readonly hasFakes: boolean };
}): boolean => isSmall && hasFakes;
