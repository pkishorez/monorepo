import { KEY } from '../contract/index.ts';

export const keyIn = (state: unknown): string | null => {
  const found = (state as Record<string, unknown> | null | undefined)?.[KEY];
  return typeof found === 'string' ? found : null;
};
