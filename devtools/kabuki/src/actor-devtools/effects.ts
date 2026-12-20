import { Effect, Schema, Stream } from 'effect';
import { Command } from '@kestack/kabuki';
import type { SelfOf } from '@kestack/kabuki/types';
import { Page } from '../services/page/contract/index.ts';
import { Size, Tab } from './shape.ts';
import type { DevtoolsShape } from './shape.ts';

const pressed = Stream.fromEventListener<KeyboardEvent>(
  globalThis as unknown as Stream.EventListener<KeyboardEvent>,
  'keydown',
);

export const keep = Command.make('keep', {
  args: Schema.Struct({ size: Size, tab: Tab }),
  run: (kept) => Effect.flatMap(Page, (page) => page.keep(kept)),
});

export const toggleOnShortcut = (self: SelfOf<typeof DevtoolsShape>) =>
  typeof globalThis.addEventListener !== 'function'
    ? Effect.void
    : Stream.runForEach(pressed, (event) => {
        if (event.key !== '/' || !(event.ctrlKey || event.metaKey))
          return Effect.void;
        event.preventDefault();
        return self.send({ _tag: 'Toggled' });
      });
