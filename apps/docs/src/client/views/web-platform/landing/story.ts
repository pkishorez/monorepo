import type { Story } from '../../shared/landing/index.ts';

export const IDEAS: ReadonlyArray<Story> = [
  {
    shape: 'layers',
    label: 'three layers',
    title: 'Foundations first.',
    body: 'Tokens, type, density and motion at the bottom. Components are built only from them, and blocks only from components. Nothing reaches past the layer under it.',
  },
  {
    shape: 'themes',
    label: 'tokens',
    title: 'Every color has a job.',
    body: 'A component never names a color, only what it is for: `background`, `muted`, `ring`. So one screen reads right in every theme, and a new theme is one file.',
  },
  {
    shape: 'density',
    label: 'density',
    title: 'Sized by the pointer.',
    body: 'Under a mouse a control is 36px; under a thumb, 44px, and its text 16px so iOS never zooms. One class, `h-control`, does both. The pointer decides, never the width.',
  },
  {
    shape: 'shell',
    label: 'blocks',
    title: 'Compose, never restyle.',
    body: 'An App Shell, a List, a Chat, a Sidebar: blocks that already know a phone from a desk. Apps put them together. What an app needs and can’t find is added here.',
  },
];

export const ENDING = {
  label: 'start here',
  title: 'Start with the tokens.',
  pitch: 'Three parts, each built on the one before.',
} as const;
