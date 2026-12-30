export const SIZES = { small: 1, medium: 2, large: 3.5 } as const;
export type Size = keyof typeof SIZES;
