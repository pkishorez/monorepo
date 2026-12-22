import { Effect } from 'effect';
import { live, settle } from './effects.js';
import { BrowserShape } from './shape.js';

export const Browser = BrowserShape.build({
  init: ({ chosen }) => ({
    model: { chosen, url: chosen.url },
    state: { _tag: 'Opening' },
  }),
  operations: {
    close: (self) => Effect.asVoid(self.send({ _tag: 'CloseAsked' })),
    settle,
  },
  workers: {
    life: {
      each: ({ state }) => (state._tag === 'Failed' ? [] : ['1']),
      run: live,
    },
  },
  states: {
    Opening: {
      on: {
        DownloadNeeded: () => ({ state: { _tag: 'Downloading' } }),
        Opened: ({ page }) => ({ state: { _tag: 'Open', page } }),
        CloseAsked: () => ({ state: { _tag: 'Closing' } }),
        Ended: ({ problem }) => ({ state: { _tag: 'Failed', problem } }),
      },
    },
    Downloading: {
      on: {
        Downloaded: () => ({ state: { _tag: 'Opening' } }),
        CloseAsked: () => ({ state: { _tag: 'Closing' } }),
        Ended: ({ problem }) => ({ state: { _tag: 'Failed', problem } }),
      },
    },
    Open: {
      on: {
        Moved: ({ url }) => ({ model: { url } }),
        CloseAsked: () => ({ state: { _tag: 'Closing' } }),
        Ended: ({ problem }) => ({ state: { _tag: 'Failed', problem } }),
      },
    },
    Closing: { on: { Ended: () => ({ emit: { _tag: 'Went' } }) } },
    Failed: { on: { CloseAsked: () => ({ emit: { _tag: 'Went' } }) } },
  },
});
