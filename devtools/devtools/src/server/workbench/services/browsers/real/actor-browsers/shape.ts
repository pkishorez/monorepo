import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Chosen } from './children/actor-browser/index.js';

export const BrowsersShape = Actor.define('Browsers', {
  description:
    'Every browser DevTools has open on a web app, each by its Kabuki Session’s name, until it is closed',
  model: { browsers: Schema.Array(Chosen) },
  message: {
    Chose: { chosen: Chosen },
    Went: {
      id: Schema.String.annotate({
        examples: ['browser-1.web.main.shop', 'browser-2.web.main.shop'],
      }),
    },
  },
  operations: {
    open: {
      args: { chosen: Chosen },
      result: Schema.Literals(['Opened', 'Held']),
    },
    waitGone: { args: { id: Schema.String }, result: Schema.Void },
  },
});
