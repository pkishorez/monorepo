import { View } from '@kestack/kabuki/react';
import { checkBrowser, pause, play, seek, showFilm } from './effects.ts';
import { FilmShape } from './shape.ts';
import { NEEDS_CHROME } from './shared/index.ts';
import { Body } from './view/index.ts';

export const Film = FilmShape.build({
  init: ({ film }) => ({ model: { film }, state: { _tag: 'Checking' } }),
  states: {
    Checking: {
      workers: { browser: { run: checkBrowser } },
      on: {
        Checked: ({ canPlay }) => ({
          state: canPlay
            ? { _tag: 'Live', t: 0, playing: false }
            : { _tag: 'Saved', why: NEEDS_CHROME },
        }),
      },
    },
    Live: {
      workers: { screen: { run: showFilm } },
      on: {
        PlayAsked: () => ({ command: play() }),
        PauseAsked: () => ({ command: pause() }),
        Sought: ({ t }, { state }) => ({
          state: { ...state, t },
          command: seek({ t }),
        }),
        Moved: ({ t, playing }) => ({ state: { _tag: 'Live', t, playing } }),
        Told: () => ({}),
        Broke: ({ why }) => ({ state: { _tag: 'Saved', why } }),
        VideoAsked: () => ({ state: { _tag: 'Saved', why: null } }),
      },
    },
    Saved: {
      on: {
        LiveAsked: () => ({ state: { _tag: 'Checking' } }),
      },
    },
  },
});

export const FilmView = View.make(Film, (self) => <Body {...self} />);
