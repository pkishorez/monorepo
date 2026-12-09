import type { Change } from '../../logic/shared/index.ts';

export interface Actions {
  readonly change: (change: Change) => void;
  readonly dismiss: (id: string) => void;
}
