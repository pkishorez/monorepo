import { Effect, Stream } from 'effect';
import type { WorkersOf } from '@kestack/kabuki/types';
import type { DevtoolsShape } from './shared/index.ts';

const pressed = Stream.fromEventListener<KeyboardEvent>(
  globalThis as unknown as Stream.EventListener<KeyboardEvent>,
  'keydown',
);

export const workers: WorkersOf<typeof DevtoolsShape> = {
  shortcut: {
    each: ({ model }) => (model.inline ? [] : ['Ctrl /']),
    run: (self) =>
      typeof globalThis.addEventListener !== 'function'
        ? Effect.void
        : Stream.runForEach(pressed, (event) => {
            if (event.key !== '/' || !(event.ctrlKey || event.metaKey))
              return Effect.void;
            event.preventDefault();
            return self.send({ _tag: 'Toggled' });
          }),
  },
};
