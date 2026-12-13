import { Clock, Effect } from 'effect';
import type { OperationsOf, SelfOf } from '@kestack/kabuki/types';
import { ItemNotFound } from '../../../../../../actions.ts';
import { Shelf } from '../../../../services/shelf/contract/index.ts';
import type { ItemShape } from './shared/index.ts';

type Self = SelfOf<typeof ItemShape>;

type Held = Effect.Success<Self['get']>;

const leaving = (held: Held) =>
  held.state._tag === 'Removing' || held.state._tag === 'Gone';

const here = (held: Held) =>
  leaving(held)
    ? Effect.fail(new ItemNotFound({ id: held.model.row.id }))
    : Effect.succeed(held.model.row);

const alive = (self: Self) => Effect.flatMap(self.get, here);

const landed = (self: Self, test: (held: Held) => boolean) =>
  Effect.flatMap(
    self.until((held) => test(held) || leaving(held)),
    here,
  );

export const operations = {
  place: (self, { next, folder }) =>
    Effect.gen(function* () {
      const row = yield* alive(self);
      const placed = {
        next: next ?? row.next,
        folder: folder === undefined ? row.folder : folder,
      };
      if (placed.next === row.next && placed.folder === row.folder) return row;
      const placedAt = yield* Clock.currentTimeMillis;
      yield* self.send({ _tag: 'Placed', ...placed, placedAt });
      return yield* landed(
        self,
        (held) => held.model.row.placedAt === placedAt,
      );
    }),
  file: (self, { folder }) =>
    Effect.gen(function* () {
      const row = yield* alive(self);
      if (row.folder === folder) return row;
      yield* self.send({ _tag: 'Filed', folder });
      return yield* landed(self, (held) => held.model.row.folder === folder);
    }),
  watch: (self, { watched }) =>
    Effect.gen(function* () {
      yield* alive(self);
      yield* self.send({ _tag: 'Watched', watched });
      return yield* landed(self, (held) => held.model.row.watched === watched);
    }),
  arrange: (self, { asked }) => {
    const ticket = crypto.randomUUID();
    const mine = (held: Held) =>
      held.state._tag === 'Arranging' && held.state.ticket === ticket;
    return Effect.gen(function* () {
      yield* alive(self);
      yield* self.send({ _tag: 'ArrangeAsked', ticket });
      const row = yield* landed(self, mine);
      const next = yield* (yield* Shelf).arrange(row, asked);
      yield* self.send({ _tag: 'Arranged', ticket, row: next });
      const now = yield* landed(self, (held) => !mine(held));
      const { next: up, folder, placedAt, watched } = now;
      return { ...next, next: up, folder, placedAt, watched };
    }).pipe(
      Effect.onExit((exit) =>
        exit._tag === 'Success'
          ? Effect.void
          : Effect.asVoid(self.send({ _tag: 'ArrangeDropped', ticket })),
      ),
    );
  },
  remove: (self) =>
    Effect.gen(function* () {
      yield* alive(self);
      yield* self.send({ _tag: 'RemoveAsked' });
      yield* self.until((held) => held.state._tag === 'Gone');
    }),
} satisfies OperationsOf<typeof ItemShape>;
