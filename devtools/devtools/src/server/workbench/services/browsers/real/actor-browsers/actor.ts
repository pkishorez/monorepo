import { Actor } from '@kestack/kabuki';
import { Browser } from './children/actor-browser/index.js';
import { open, waitGone } from './effects.js';
import { BrowsersShape } from './shape.js';

export const Browsers = BrowsersShape.build({
  init: () => ({ model: { browsers: [] } }),
  operations: { open, waitGone },
  on: {
    Chose: ({ chosen }, { model }) =>
      model.browsers.some(({ id }) => id === chosen.id)
        ? {}
        : { model: { browsers: [...model.browsers, chosen] } },
    Went: ({ id }, { model }) => ({
      model: { browsers: model.browsers.filter((one) => one.id !== id) },
    }),
  },
  children: {
    browsers: Actor.child(Browser, {
      each: ({ model }) => model.browsers,
      key: ({ id }) => id,
      input: ({ row }) => ({ chosen: row }),
      emits: { Went: (_, id) => ({ _tag: 'Went', id }) },
    }),
  },
});
