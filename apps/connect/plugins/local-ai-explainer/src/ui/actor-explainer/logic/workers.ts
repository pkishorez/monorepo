import { Cause, Effect, type Exit, Stream } from 'effect';
import { Files, Plugin } from '@kestack/connect-plugin/ui';
import type { WorkersOf } from '@kestack/kabuki/types';
import { ExplainerPlugin } from '../../../plugin.ts';
import type { ExplainerShape } from './shared/index.ts';
import { EditItem } from '../../replica/index.ts';

const dropFailed = Effect.flatMap(
  EditItem.transactions.effect.snapshot,
  Effect.forEach(
    ({ id, status }) =>
      status === 'failed' ? EditItem.effect.dismiss(id) : Effect.void,
    { discard: true },
  ),
);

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
          const sent: Exit.Exit<unknown, unknown> = yield* seconds !== null
            ? Effect.exit(
                Plugin.client(ExplainerPlugin)
                  .on(computer)
                  .playback_position({ id, lesson, seconds }),
              )
            : Effect.exit(
                EditItem.effect
                  .run({
                    computer,
                    edit: { _tag: 'Mark', id, lesson, done: !!done },
                  })
                  .pipe(Effect.tapError(() => dropFailed)),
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
