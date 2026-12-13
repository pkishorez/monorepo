import { Clock, Effect } from 'effect';
import type { OperationsOf, SelfOf, Sent } from '@kestack/kabuki/types';
import { ItemNotFound } from '../../../../../../actions.ts';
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

const told = (self: Self, message: Parameters<Self['send']>[0]) =>
  Effect.gen(function* () {
    yield* alive(self);
    yield* self.send(message);
    return yield* alive(self);
  });

const holds = (ticket: string) => (held: Held) =>
  (held.state._tag === 'Arranging' && held.state.ticket === ticket) ||
  held.model.asked.some(
    (pending) => pending._tag !== 'Remove' && pending.ticket === ticket,
  );

const done = (self: Self, ticket: string, sent: Sent) =>
  Effect.andThen(
    sent === 'queued'
      ? self.until(
          (held) =>
            holds(ticket)(held) ||
            held.model.ended.some((ending) => ending.ticket === ticket) ||
            leaving(held),
        )
      : Effect.void,
    self.until((held) => !holds(ticket)(held) || leaving(held)),
  );

const ended = (held: Held, ticket: string) =>
  Effect.flatMap(here(held), (row) => {
    const ending = held.model.ended.find((each) => each.ticket === ticket);
    if (ending !== undefined && ending.failed !== null)
      return Effect.die(new Error(ending.failed));
    return Effect.succeed(ending?.row ?? row);
  });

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
      return yield* told(self, { _tag: 'Placed', ...placed, placedAt });
    }),
  file: (self, { folder }) =>
    Effect.gen(function* () {
      const row = yield* alive(self);
      if (row.folder === folder) return row;
      return yield* told(self, { _tag: 'Filed', folder });
    }),
  watch: (self, { watched }) => told(self, { _tag: 'Watched', watched }),
  arrange: (self, { asked }) =>
    Effect.gen(function* () {
      yield* alive(self);
      const ticket = crypto.randomUUID();
      const sent = yield* self.send({ _tag: 'ArrangeAsked', ticket, asked });
      return yield* ended(yield* done(self, ticket, sent), ticket);
    }),
  share: (self, { notes }) =>
    Effect.gen(function* () {
      yield* alive(self);
      const ticket = crypto.randomUUID();
      const sent = yield* self.send({ _tag: 'ShareAsked', ticket, notes });
      yield* ended(yield* done(self, ticket, sent), ticket);
    }),
  remove: (self) =>
    Effect.gen(function* () {
      yield* alive(self);
      yield* self.send({ _tag: 'RemoveAsked' });
      yield* self.until((held) => held.state._tag === 'Gone');
    }),
} satisfies OperationsOf<typeof ItemShape>;
