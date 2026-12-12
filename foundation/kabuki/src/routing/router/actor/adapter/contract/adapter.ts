import { Context } from 'effect';

export interface AdapterShape {
  readonly url: () => string;
  readonly hash?: () => string;
  readonly key: () => string | null;
  readonly listen: (changed: () => void) => () => void;
  readonly push: (url: string, key: string) => void;
  readonly replace: (url: string, key: string) => void;
  readonly go: (by: number) => void;
  readonly leave: (
    url: string,
    options?: { readonly replace?: boolean },
  ) => void;
}

export class Adapter extends Context.Service<Adapter, AdapterShape>()(
  '@kestack/kabuki/routing/Adapter',
) {}

export const KEY = '@kestack/kabuki/routing';
