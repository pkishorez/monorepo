import { Effect, Schema, Stream } from 'effect';
import { Command } from '@kestack/kabuki';
import type { SelfOf } from '@kestack/kabuki/types';
import { Page } from '../services/page/contract/index.ts';
import { isPressed, shortcutKeys } from './shared/index.ts';
import type { OverlayShape } from './shape.ts';

const pressed = Stream.fromEventListener<KeyboardEvent>(
  globalThis as unknown as Stream.EventListener<KeyboardEvent>,
  'keydown',
);

export const keep = Command.make('keep', {
  args: Schema.Struct({
    open: Schema.Boolean,
    width: Schema.Number,
    tab: Schema.String,
  }),
  run: (kept) => Effect.flatMap(Page, (page) => page.keep(kept)),
});

export const toggleOnShortcut = (
  self: SelfOf<typeof OverlayShape>,
  shortcut: string,
) => {
  const keys = shortcutKeys(shortcut);
  return typeof globalThis.addEventListener !== 'function' || keys === null
    ? Effect.void
    : Stream.runForEach(pressed, (event) => {
        if (!isPressed(keys, event)) return Effect.void;
        event.preventDefault();
        return self.send({ _tag: 'Toggled' });
      });
};
