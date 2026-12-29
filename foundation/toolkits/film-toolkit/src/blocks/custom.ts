import type { Block } from './block.ts';

export const custom = <Moves = unknown>({
  soft = 0.03,
  ...block
}: Pick<
  Block<Moves>,
  'size' | 'build' | 'moves' | 'colour' | 'sound' | 'bounce' | 'fades'
> & {
  readonly soft?: number;
}): Block<Moves> => ({ what: 'custom', soft, needs: [], ...block });
