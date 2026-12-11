import { KEY } from '../contract/index.ts';

/** The key in a history entry's state, if the router wrote one. */
export const keyIn = (state: unknown): string | null => {
  const found = (state as Record<string, unknown> | null | undefined)?.[KEY];
  return typeof found === 'string' ? found : null;
};
