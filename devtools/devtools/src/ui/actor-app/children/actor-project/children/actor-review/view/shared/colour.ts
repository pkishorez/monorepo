import type { Colour } from '../../shared/index.js';

export const COLOUR: Readonly<Record<Colour, string>> = {
  added: 'text-(--change-added)',
  modified: 'text-(--change-modified)',
  deleted: 'text-(--change-deleted) line-through',
  unchanged: 'text-muted-foreground',
};
