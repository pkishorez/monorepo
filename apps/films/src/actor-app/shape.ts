import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Projector } from '../services/projector/contract/index.ts';

const FilmName = Schema.String.annotate({
  examples: ['blocks', 'moves', 'web-page'],
});

export const AppShape = Actor.define('App', {
  description: 'Films: the list of films, and the one picked',
  requires: [Projector],
  model: { film: FilmName },
  message: {
    FilmPicked: Schema.Struct({ film: FilmName }).annotate({
      title: 'Pick a film',
      description: 'Puts another film on the screen, stopped at its start.',
    }),
  },
});
