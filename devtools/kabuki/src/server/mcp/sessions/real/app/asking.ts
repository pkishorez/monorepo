import { Cause, Effect, Option } from 'effect';
import { RpcClientError } from 'effect/rpc';
import type { TabClient } from '../../../../rpc/contract/index.ts';
import {
  type Entry,
  InstanceNotFound,
  type Node,
  type Step,
  type Stepped,
} from '../../../../rpc/session/contract/index.ts';
import { KabukiSessionNotFound } from '../../../../rpc/sessions/contract/index.ts';
import type { KabukiSessionsCalls } from '../../../../services/kabuki-sessions/contract/index.ts';
import { type NameOf, addressOf, nameOf, namesOf } from '../words/names.ts';
import { seconds } from '../words/text.ts';
import { chainsOf } from './history/chains.ts';
import { changesOf, drawn } from './history/details.ts';
import { type Held, lineOf, changedSince, readHeld } from './history/held.ts';
import { linesOf } from './history/timeline.ts';
import { stepOf } from './history/step.ts';
import { failedLine, lookOf, problemsOf } from './now/look.ts';
import { settle } from './now/settle.ts';

const AFTER = 10;

const every = (node: Node): ReadonlyArray<Node> => [
  node,
  ...node.children.flatMap(every),
];

const atOf = (at: Step | undefined) => (at === undefined ? {} : { at });

export const stepNow = (client: TabClient) =>
  client.step({}).pipe(Effect.catchTag('StepNotFound', Effect.die));

const lookAll = (
  client: TabClient,
  { at }: Stepped,
  addresses: ReadonlyArray<string>,
) =>
  Effect.forEach(
    addresses,
    (address) =>
      client
        .look({ at, address })
        .pipe(Effect.catchTag('InstanceNotFound', Effect.die)),
    { concurrency: 'unbounded' },
  );

const lookModels = (client: TabClient, stepped: Stepped) =>
  Effect.map(
    lookAll(
      client,
      stepped,
      every(stepped.tree).map(({ address }) => address),
    ),
    (looks) =>
      Object.fromEntries(looks.map(({ address, model }) => [address, model])),
  );

export const findAddresses = (
  { tree, at }: Stepped,
  given: ReadonlyArray<string>,
): Effect.Effect<ReadonlyArray<string>, InstanceNotFound> => {
  const names = namesOf(tree);
  return Effect.forEach(given, (one) => {
    const address = addressOf(names, one);
    return address === undefined
      ? Effect.fail(
          new InstanceNotFound({
            instance: one,
            at,
            available: names.map(({ name }) => name),
          }),
        )
      : Effect.succeed(address);
  });
};

export const pastAddress = (
  line: ReadonlyArray<Entry>,
  name: NameOf,
  given: string,
) => {
  const addresses = new Set(
    line.flatMap(({ to, from }) =>
      from.kind === 'outside' ? [to] : [to, from.instance],
    ),
  );
  return [...addresses].find(
    (address) =>
      address === given || name(address).toLowerCase() === given.toLowerCase(),
  );
};

const newSince = (held: Held, after: number | null) =>
  chainsOf(lineOf(held).filter(({ id }) => after === null || id > after));

const fromDevtools = (address: string) => (entry: Entry) =>
  entry.to === address &&
  entry.from.kind === 'outside' &&
  entry.from.name === 'devtools';

export const asking = (sessions: KabukiSessionsCalls) => {
  const gone = (name: string) =>
    Effect.flatMap(sessions.list, (listed) =>
      Effect.fail(
        new KabukiSessionNotFound({
          name,
          available: listed.map((one) => one.name),
        }),
      ),
    );
  const on = <A, E>(
    name: string,
    call: (
      client: TabClient,
    ) => Effect.Effect<
      A,
      E | KabukiSessionNotFound | RpcClientError.RpcClientError
    >,
  ) =>
    sessions.ask(name, call).pipe(
      Effect.catchIf(
        (error): error is RpcClientError.RpcClientError =>
          error instanceof RpcClientError.RpcClientError,
        () => gone(name),
      ),
      Effect.catchCause((cause) =>
        Cause.hasInterruptsOnly(cause) ? gone(name) : Effect.failCause(cause),
      ),
    );
  const readHistory = (name: string, client: TabClient) =>
    Effect.flatMap(
      readHeld(client),
      Option.match({ onNone: () => gone(name), onSome: Effect.succeed }),
    );
  const looked = (client: TabClient, at?: Step) =>
    Effect.gen(function* () {
      const stepped = yield* client.step(atOf(at));
      const models = yield* lookModels(client, stepped);
      return lookOf({ stepped, models, opened: [] }, nameOf(stepped.tree));
    });
  const lookedInto = (
    client: TabClient,
    at: Step | undefined,
    open: ReadonlyArray<string>,
  ) =>
    Effect.gen(function* () {
      const stepped = yield* client.step(atOf(at));
      const addresses = yield* findAddresses(stepped, open);
      const opened = yield* lookAll(client, stepped, addresses);
      return lookOf({ stepped, models: {}, opened }, nameOf(stepped.tree));
    });
  const settled = (
    name: string,
    client: TabClient,
    known: ReadonlySet<string>,
    start: Held,
  ) =>
    Effect.gen(function* () {
      const read = Effect.all([
        stepNow(client),
        readHistory(name, client),
      ]).pipe(
        Effect.map(([stepped, held]) => ({
          stepped,
          changed: changedSince(held, start.newest),
        })),
      );
      const settling = yield* settle(read, known);
      const after = yield* readHistory(name, client);
      return { start, settling, after };
    });
  const followed = (
    client: TabClient,
    sent: string,
    address: string | undefined,
    { start, settling, after }: Effect.Success<ReturnType<typeof settled>>,
  ) =>
    drawn(client, after, (details) => {
      const chains = newSince(after, start.newest);
      const name = nameOf(settling.stepped.tree, changesOf(details));
      const begun =
        address === undefined
          ? undefined
          : chains.find((chain) => chain.entries.some(fromDevtools(address)));
      const rest = chains.filter((chain) => chain !== begun);
      const { lines, shown, wanted } = linesOf(rest, name, AFTER, details);
      const step =
        begun === undefined ? undefined : stepOf(begun, name, details);
      const still =
        settling.stepped.work === undefined
          ? []
          : problemsOf(settling.stepped.work, name);
      return {
        drawn: [
          `${sent} · ${settling.settled ? `settled in ${seconds(settling.waited)}` : settling.failed.length > 0 ? `a failure after ${seconds(settling.waited)}` : `not settled after ${seconds(settling.waited)}`}`,
          ...(address === undefined
            ? []
            : step === undefined
              ? ['no Step was recorded for it']
              : [step.drawn]),
          ...(lines.length === 0
            ? []
            : [
                address === undefined ? 'Chains after it:' : 'then:',
                ...lines.map((line) => `  ${line}`),
                ...(shown.length < rest.length
                  ? [`  … ${rest.length - shown.length} more: kabuki_timeline`]
                  : []),
              ]),
          ...(settling.failed.length === 0
            ? []
            : [
                'new failures:',
                ...settling.failed.map((one) => `  ${failedLine(one, name)}`),
              ]),
          ...(settling.settled ||
          settling.failed.length > 0 ||
          still.length === 0
            ? []
            : ['problems at the head:', ...still.map((one) => `  ${one}`)]),
        ].join('\n'),
        wanted: [...wanted, ...(step?.wanted ?? [])],
      };
    });

  return { on, gone, readHistory, looked, lookedInto, settled, followed };
};

export type Asking = ReturnType<typeof asking>;
