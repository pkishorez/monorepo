export const LONGEST_WORDS = 200;
export const LONGEST_PERMISSION = 100;
export const MOST_PERMISSIONS = 100;

export const isWords = (value: unknown): value is string =>
  typeof value === 'string' &&
  value.trim().length > 0 &&
  value.length <= LONGEST_WORDS;
