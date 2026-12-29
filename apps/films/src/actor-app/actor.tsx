import { Actor } from '@kestack/kabuki';
import { View } from '@kestack/kabuki/react';
import { firstFilm } from '../../films/library.ts';
import { Film, FilmView } from './children/actor-film/index.ts';
import { AppShape } from './shape.ts';
import { Body } from './view/index.ts';

export const App = AppShape.build({
  init: () => ({ model: { film: firstFilm } }),
  on: {
    FilmPicked: ({ film }) => ({ model: { film } }),
  },
  children: {
    film: Actor.child(Film, {
      each: ({ model }) => [model.film],
      key: (film) => film,
      input: ({ row }) => ({ film: row }),
    }),
  },
});

export const AppView = View.make(App, (self) => (
  <Body
    {...self}
    film={self.children.film.map((one) => (
      <FilmView key={one.key} instance={one} />
    ))}
  />
));
