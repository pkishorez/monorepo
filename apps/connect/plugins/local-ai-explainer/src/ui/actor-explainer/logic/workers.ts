import { Cause, Effect, Stream, Schema } from 'effect';
import { Account, Files, Plugin } from '@kestack/connect-plugin/ui';
import type { WorkersOf } from '@kestack/kabuki/types';
import { ExplainerPlugin } from '../../../plugin.ts';
import { Pending, type ExplainerShape } from './shared/index.ts';
import { save } from './commands.ts';
const read = (key: string) => {
  if (typeof window === 'undefined') return [];
  try {
    return Schema.decodeUnknownSync(Schema.Array(Pending))(
      JSON.parse(localStorage.getItem(key) ?? '[]'),
    );
  } catch {
    return [];
  }
};
export const workers: WorkersOf<typeof ExplainerShape> = {
  files: {
    run: (self) =>
      Effect.gen(function* () {
        const { props } = yield* self.get;
        yield* (yield* Files)
          .at(props.computer.id)
          .kept.pipe(
            Stream.runForEach((files) =>
              self.send({ _tag: 'FilesChanged', files }),
            ),
          );
      }),
  },
  outbox: {
    run: (self) =>
      Effect.gen(function* () {
        const computer = (yield* self.get).props.computer.id;
        const key = JSON.stringify(['explainer', yield* Account, computer]);
        const stored = read(key);
        if (stored.length)
          yield* self.send({ _tag: 'PendingChanged', items: stored });
        yield* self.changes.pipe(
          Stream.map(({ model }) => model.pending),
          Stream.changes,
          Stream.runForEach((items) =>
            Effect.sync(() => {
              if (typeof window === 'undefined') return;
              try {
                if (items.length)
                  localStorage.setItem(key, JSON.stringify(items));
                else localStorage.removeItem(key);
              } catch {
                return;
              }
            }),
          ),
        );
      }),
  },
  send: {
    while: ({ props, model }) =>
      props.computer.reachable && model.pending.length > 0,
    run: (self) =>
      Effect.gen(function* () {
        let cursor = 0;
        while (true) {
          const { props, model } = yield* self.get;
          const item = model.pending[cursor % model.pending.length];
          if (!item) return;
          const { id, lesson, seconds, done } = item,
            computer = props.computer.id;
          const sent = yield* Effect.exit(
            seconds !== null
              ? Effect.asVoid(
                  Plugin.client(ExplainerPlugin)
                    .on(computer)
                    .playback_position({ id, lesson, seconds }),
                )
              : Effect.asVoid(
                  save({
                    computer,
                    input: { edit: { _tag: 'Mark', id, lesson, done: !!done } },
                  }),
                ),
          );
          if (sent._tag === 'Failure') {
            const reason = Cause.squash(sent.cause);
            if (
              typeof reason === 'object' &&
              reason &&
              '_tag' in reason &&
              reason._tag === 'ItemUnavailable'
            ) {
              yield* self.send({
                _tag: 'Notice',
                text: 'A lesson is no longer available. Its progress could not sync.',
              });
            } else {
              cursor++;
              yield* Effect.sleep('5 seconds');
              continue;
            }
          }
          const now = (yield* self.get).model.pending;
          yield* self.send({
            _tag: 'PendingChanged',
            items: now.filter(
              (x) =>
                x.id !== id ||
                x.lesson !== lesson ||
                x.seconds !== seconds ||
                x.done !== done,
            ),
          });
        }
      }),
  },
};
