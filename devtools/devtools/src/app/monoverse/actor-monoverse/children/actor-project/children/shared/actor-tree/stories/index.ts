import { Story } from '@kestack/kabuki/fake';

import { Tree } from '../index.js';

const story = Story.for(Tree);

const cloudContract = 'apps/connect/contracts/cloud';
const pluginContract = 'apps/connect/contracts/plugin';

export const repoTreeStories = [
  story('selects the Cloud contract', {
    about:
      'Its Package dependencies light up as arcs, and the selection lists what it depends on and what uses it.',
    steps: [story.send({ _tag: 'Selected', path: cloudContract })],
    expect: (tree) => tree.model.selected === cloudContract,
    next: [
      story('picks the Plugin contract it depends on', {
        steps: [story.send({ _tag: 'Picked', path: pluginContract })],
        expect: (tree) => tree.model.selected === pluginContract,
      }),
    ],
  }),
  story('shows apps/connect alone', {
    about:
      'The Connect packages, with the Packages outside it they depend on drawn dimmed.',
    steps: [story.send({ _tag: 'Focused', path: 'apps/connect' })],
    expect: (tree) => tree.model.focus === 'apps/connect',
    next: [
      story('picks a Package outside it', {
        steps: [story.send({ _tag: 'Picked', path: 'foundation/kabuki' })],
        expect: (tree) =>
          tree.model.focus === null &&
          tree.model.selected === 'foundation/kabuki',
      }),
    ],
  }),
];
