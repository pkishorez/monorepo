import { Locator, Scene } from '@kestack/kabuki/fake';
import { Fakes } from '../index.ts';

const scene = Scene.for(Fakes);

const WRITES = 'opens/writes-one';

const PLAY = Locator.role('button', { name: 'Play Writes one' });

export const scenes = [
  scene('plays one of the app’s Scenes', {
    steps: [scene.click(PLAY)],
    expect: (fakes) => fakes._tag === 'At' && fakes.state.id === WRITES,
  }),
  scene('plays one that stops on the way', {
    steps: [
      Scene.control('session', 'Broke', {
        id: WRITES,
        reason: 'the note was never saved',
      }),
      scene.click(PLAY),
    ],
    expect: (fakes) =>
      fakes.model.failures[WRITES] === 'the note was never saved',
    see: [Locator.text('the note was never saved')],
  }),
];
