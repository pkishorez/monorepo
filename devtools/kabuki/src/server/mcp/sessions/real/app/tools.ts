import { Effect } from 'effect';
import {
  InstanceNotFound,
  StepNotFound,
} from '../../../../rpc/session/contract/index.ts';
import type { Toolkit } from 'effect/ai';
import type { SessionsTools } from '../../contract/index.ts';
import { addressOf, nameOf, namesOf } from '../words/names.ts';
import { findAddresses, pastAddress, stepNow } from './asking.ts';
import type { Asking } from './asking.ts';
import { chainsOf } from './history/chains.ts';
import { changesOf, drawn, knownOf } from './history/details.ts';
import { lineOf, lineThrough } from './history/held.ts';
import { chainOf, stepOf } from './history/step.ts';
import { timelineOf } from './history/timeline.ts';
import { failuresOf } from './now/look.ts';

type Handlers = Toolkit.HandlersFrom<Toolkit.Tools<typeof SessionsTools>>;

export const appTools = ({
  on,
  readHistory,
  looked,
  lookedInto,
  settled,
  followed,
}: Asking): Pick<
  Handlers,
  | 'kabuki_look'
  | 'kabuki_instance'
  | 'kabuki_timeline'
  | 'kabuki_step'
  | 'kabuki_send'
> => ({
  kabuki_look: ({ session, at, open = [] }) =>
    on(session, (client) =>
      open.length === 0 ? looked(client, at) : lookedInto(client, at, open),
    ),
  kabuki_instance: ({ session, instance, at }) =>
    on(session, (client) => lookedInto(client, at, [instance])),
  kabuki_timeline: ({ session, instance, ...filter }) =>
    on(session, (client) =>
      Effect.gen(function* () {
        const [held, now] = yield* Effect.all([
          readHistory(session, client),
          stepNow(client),
        ]);
        const line = lineOf(held);
        const address =
          instance === undefined
            ? undefined
            : (addressOf(namesOf(now.tree), instance) ??
              pastAddress(
                line,
                nameOf(now.tree, changesOf(knownOf(client, held))),
                instance,
              ));
        if (instance !== undefined && address === undefined)
          return yield* new InstanceNotFound({
            instance,
            at: now.at,
            available: namesOf(now.tree).map(({ name: one }) => one),
          });
        return yield* drawn(client, held, (details) =>
          timelineOf(
            held.now,
            line,
            {
              ...filter,
              ...(address === undefined ? {} : { instance: address }),
            },
            nameOf(now.tree, changesOf(details)),
            details,
          ),
        );
      }),
    ),
  kabuki_step: ({ session, id }) =>
    on(session, (client) =>
      Effect.gen(function* () {
        const [held, now] = yield* Effect.all([
          readHistory(session, client),
          stepNow(client),
        ]);
        const chain = chainOf(chainsOf(lineThrough(held, id)), id);
        if (chain === undefined) {
          const ids = [...held.entries.keys()];
          return yield* new StepNotFound({
            step: id,
            oldest: ids.length === 0 ? null : Math.min(...ids),
            newest: ids.length === 0 ? null : Math.max(...ids),
          });
        }
        const last = chain.entries.at(-1)!;
        const step = yield* drawn(client, held, (details) =>
          stepOf(chain, nameOf(now.tree, changesOf(details)), details),
        );
        return [step, `the tree after it: kabuki_look at: ${last.id}`].join(
          '\n',
        );
      }),
    ),
  kabuki_send: ({ session, to, message }) =>
    on(session, (client) =>
      Effect.gen(function* () {
        const now = yield* stepNow(client);
        const [address] = yield* findAddresses(now, [to]);
        const start = yield* readHistory(session, client);
        const sent = yield* client.send({ to: address!, message });
        const after = yield* settled(
          session,
          client,
          failuresOf(now.work),
          start,
        );
        return yield* followed(client, `${sent}`, address, after);
      }).pipe(
        Effect.catchIf(
          (error): error is InstanceNotFound =>
            error instanceof InstanceNotFound,
          ({ at }) =>
            Effect.flatMap(stepNow(client), (now) =>
              Effect.fail(
                new InstanceNotFound({
                  instance: to,
                  at,
                  available: namesOf(now.tree).map(({ name }) => name),
                }),
              ),
            ),
        ),
      ),
    ),
});
