import { Scene } from '@kestack/kabuki/fake';
import { World, WorldView } from '../index.ts';

const scene = Scene.for(World, { view: WorldView });

const WRITES = 'opens/writes-one';

const NOTE = 'Note:empty';

export const scenes = [
  scene.isolated('Awake, over an app with Scenes', {
    about:
      'The fake world of a notes app with two Scenes of its own and two of its Note Actor alone.',
    props: { awake: true },
    expect: (world) =>
      world.model.scenes.some(({ kind }) => kind === 'isolated'),
    next: [
      scene('opens the Scenes', {
        steps: [scene.send({ _tag: 'ScenesOpened' })],
        expect: (world) => world.model.telling,
        next: [
          scene('plays one of the app’s Scenes', {
            steps: [scene.send({ _tag: 'Jumped', id: WRITES })],
            expect: (world) => world.model.results[WRITES]?.ok === true,
          }),
          scene('plays one that stops on the way', {
            steps: [
              Scene.control('session', 'Broke', {
                id: WRITES,
                reason: 'the note was never saved',
              }),
              scene.send({ _tag: 'Jumped', id: WRITES }),
            ],
            expect: (world) =>
              world.model.results[WRITES]?.reason ===
              'the note was never saved',
          }),
          scene('plays a Note alone', {
            steps: [scene.send({ _tag: 'Jumped', id: NOTE })],
            expect: (world) => world.model.results[NOTE]?.ok === true,
          }),
        ],
      }),
    ],
  }),
];
