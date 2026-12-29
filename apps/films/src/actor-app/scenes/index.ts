import { Locator, Scene } from '@kestack/kabuki/fake';
import { scenes as filmScenes } from '../children/actor-film/scenes/index.ts';
import { App } from '../index.ts';

const scene = Scene.for(App);

const pickFilm = (title: string) =>
  scene.click(Locator.role('button', { name: title }));

const playButton = Locator.role('button', { name: 'Play' });

export const scenes = [
  scene.opens('Opens Films', {
    expect: (app) => app.model.film === 'blocks',
    see: [playButton, Locator.text('blocks plays here')],
    next: [
      scene.child('film', 'blocks', filmScenes),
      scene('picks the film with a web page', {
        steps: [pickFilm('Web page')],
        expect: (app) => app.model.film === 'web-page',
        see: [
          Locator.text(
            'This is the saved video. It holds a real web page, which only Chrome 157 and later can draw live.',
          ),
        ],
      }),
      scene('films are slow to open', {
        steps: [Scene.control('projector', 'HoldFilms', {}), pickFilm('Moves')],
        expect: (app) => app.model.film === 'moves',
        see: [Locator.text('moves plays here').absent()],
        next: [
          scene('the film opens', {
            steps: [Scene.control('projector', 'LetFilmsGo', {})],
            see: [Locator.text('moves plays here')],
          }),
        ],
      }),
    ],
  }),
  scene.opens('Opens Films in a browser with no 3D', {
    steps: [Scene.control('projector', 'Break', {})],
    next: [
      scene('picks another film', {
        steps: [pickFilm('Moves')],
        see: [
          Locator.text('This is the saved video. This browser gives no WebGL'),
        ],
      }),
    ],
  }),
  scene.opens('Opens Films in a browser that draws web pages', {
    steps: [Scene.control('projector', 'DrawPages', {})],
    next: [
      scene('picks the film with a web page', {
        steps: [pickFilm('Web page')],
        see: [Locator.text('web-page plays here'), playButton],
      }),
    ],
  }),
];
