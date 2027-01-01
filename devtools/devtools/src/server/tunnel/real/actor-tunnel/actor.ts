import { hold, open } from './effects/index.js';
import { TunnelShape } from './shape.js';

export const Tunnel = TunnelShape.build({
  init: ({ devtools }) => ({
    model: { devtools, problem: null },
    state: { _tag: 'Closed' },
  }),
  operations: {
    open,
    close: (self) => self.send({ _tag: 'CloseAsked' }),
  },
  workers: {
    line: {
      each: ({ state }) => (state._tag === 'Closed' ? [] : ['1']),
      run: hold,
    },
  },
  states: {
    Closed: {
      on: {
        OpenAsked: () => ({
          model: { problem: null },
          state: { _tag: 'Opening' },
        }),
        CloseAsked: () => ({}),
      },
    },
    Opening: {
      on: {
        OpenAsked: () => ({}),
        Opened: ({ tunnel }) => ({ state: { _tag: 'Open', tunnel } }),
        CloseAsked: () => ({ state: { _tag: 'Closed' } }),
        Ended: ({ problem }) => ({
          model: { problem },
          state: { _tag: 'Closed' },
        }),
      },
    },
    Open: {
      on: {
        OpenAsked: () => ({}),
        CloseAsked: () => ({ state: { _tag: 'Closed' } }),
        Ended: ({ problem }) => ({
          model: { problem },
          state: { _tag: 'Closed' },
        }),
      },
    },
  },
});
