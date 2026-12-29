import { Locator, Scene } from '@kestack/kabuki/fake';
import { Film } from '../index.ts';

const scene = Scene.for(Film);

const button = (name: string) => Locator.role('button', { name });

const pick = (name: string) => scene.click(Locator.role('radio', { name }));

export const scenes = [
  scene('plays it', {
    steps: [scene.click(button('Play'))],
    expect: (film) => film._tag === 'Live' && film.state.playing,
    see: [button('Pause')],
    next: [
      scene('two seconds pass', {
        steps: [Scene.control('projector', 'PassSeconds', { seconds: 2 })],
        expect: (film) => film._tag === 'Live' && film.state.t === 2,
        next: [
          scene('pauses it', {
            steps: [scene.click(button('Pause'))],
            expect: (film) => film._tag === 'Live' && !film.state.playing,
            see: [button('Play')],
          }),
        ],
      }),
    ],
  }),
  scene('picks a chapter', {
    steps: [scene.click(button('Stack'))],
    expect: (film) => film._tag === 'Live' && film.state.t > 5,
    see: [button('Stack')],
  }),
  scene('picks the video', {
    steps: [pick('Video')],
    expect: (film) => film._tag === 'Saved',
    see: [button('Play').absent()],
    next: [
      scene('picks live again', {
        steps: [pick('Live')],
        expect: (film) => film._tag === 'Live',
        see: [button('Play')],
      }),
    ],
  }),
];
