import type { Colour } from '../../theme/index.ts';

const PRINT: Partial<Record<Colour, Colour>> = {
  clay: 'dark',
  sheet: 'dark',
  grey: 'paper',
  amber: 'dark',
};

export const printOn = (colour: Colour = 'clay'): Colour =>
  PRINT[colour] ?? 'paper';
