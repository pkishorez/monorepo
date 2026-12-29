import type { Colour } from '../theme/index.ts';
import type { Block } from './block.ts';
import { slab } from './parts/slab.ts';

export const disc = ({
  wide = 2,
  tall = 0.6,
  colour,
  sound,
}: {
  readonly wide?: number;
  readonly tall?: number;
  readonly colour?: Colour;
  readonly sound?: string;
} = {}): Block => ({
  what: 'disc',
  size: [wide, tall, wide],
  colour,
  soft: 0.07,
  sound,
  needs: [],
  build: ({ solid }) => ({
    object: solid(slab([wide, tall, wide], { corner: wide / 2 }), {
      colour,
      rough: 0.55,
    }),
  }),
});
