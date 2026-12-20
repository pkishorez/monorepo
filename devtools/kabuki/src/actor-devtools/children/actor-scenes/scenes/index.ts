import { Scene } from '@kestack/kabuki/fake';
import { Scenes, ScenesView } from '../index.ts';

const scene = Scene.for(Scenes, { view: ScenesView });

const WRITES = 'opens/writes-one';

const NOTE = 'Note:empty';

export const scenes = [
  scene.isolated('Awake, over an app with Scenes', {
    about:
      'The Scenes of a notes app: one opening with one Scene after it, and one of its Note Actor alone.',
    props: { awake: true },
    expect: (list) =>
      list._tag === 'Fresh' &&
      list.model.scenes.some(({ kind }) => kind === 'isolated'),
    next: [
      scene('plays one of the app’s Scenes', {
        steps: [scene.send({ _tag: 'Played', id: WRITES })],
        expect: (list) => list._tag === 'At' && list.state.id === WRITES,
        next: [
          scene('plays it again from the start', {
            steps: [scene.send({ _tag: 'StartedOver' })],
            expect: (list) => list._tag === 'At' && list.state.id === WRITES,
          }),
        ],
      }),
      scene('plays one that stops on the way', {
        steps: [
          Scene.control('session', 'Broke', {
            id: WRITES,
            reason: 'the note was never saved',
          }),
          scene.send({ _tag: 'Played', id: WRITES }),
        ],
        expect: (list) =>
          list.model.failures[WRITES] === 'the note was never saved',
      }),
      scene('plays a Note alone', {
        steps: [scene.send({ _tag: 'Played', id: NOTE })],
        expect: (list) => list._tag === 'At' && list.state.id === NOTE,
      }),
    ],
  }),
];
