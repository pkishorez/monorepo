export type Colour =
  | 'clay'
  | 'honey'
  | 'leaf'
  | 'ice'
  | 'sand'
  | 'plum'
  | 'rose'
  | 'stone';

export const strong = (colour: Colour) => `var(--${colour})`;
export const soft = (colour: Colour) => `var(--${colour}-soft)`;
export const ON_COLOUR = 'var(--on-colour)';
