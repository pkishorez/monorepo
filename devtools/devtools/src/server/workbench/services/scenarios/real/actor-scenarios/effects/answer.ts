import { Clock, Effect } from 'effect';
import type {
  ScenarioAnswers,
  ScenarioCall,
} from '@kestack/workbench/scenario';
import type { SelfOf } from '@kestack/kabuki/types';
import {
  InstanceRefused,
  isUp,
} from '../../../../../rpc/workbench/contract/index.js';
import type { WorktreeAt } from '../../../../../rpc/workbench/contract/index.js';
import { Browsers } from '../../../../browsers/contract/index.js';
import type { Play } from '../../../../builds/contract/index.js';
import { Instances } from '../../../../instances/contract/index.js';
import type { ScenariosShape } from '../shape.js';

type Self = SelfOf<typeof ScenariosShape>;

interface Playing extends Play {
  readonly id: string;
  readonly at: WorktreeAt;
  readonly rebuild: boolean;
}

const LONGEST_START = '15 minutes';
const LONGEST_OPEN = '5 minutes';
const LINES_OF_A_FAILURE = 40;

const refuse = (message: string) =>
  Effect.fail(new InstanceRefused({ message }));

const rowsAt = ({ project, worktree }: WorktreeAt) =>
  Effect.gen(function* () {
    return (yield* (yield* Instances).list).filter(
      (one) => one.project === project && one.worktree === worktree,
    );
  });

const rowOf = (at: WorktreeAt, name: string) =>
  Effect.map(rowsAt(at), (rows) => rows.find((one) => one.name === name));

const running = (at: WorktreeAt, name: string) =>
  Effect.gen(function* () {
    const instances = yield* Instances;
    yield* Effect.timeoutOption(
      instances.settle({ ...at, name }),
      LONGEST_START,
    );
    const isAnswering = yield* instances.answers({ ...at, name });
    if (!isAnswering) {
      const { text } = yield* instances.log({ ...at, name });
      const last = text.trimEnd().split('\n').slice(-LINES_OF_A_FAILURE);
      return yield* refuse(`${name} did not start:\n${last.join('\n')}`);
    }
    const row = yield* rowOf(at, name);
    return { name, address: row?.address ?? null };
  });

const asked = (at: WorktreeAt, what: string) =>
  Effect.gen(function* () {
    const instances = yield* Instances;
    const app = (yield* instances.apps(at)).find(({ id }) => id === what);
    const way = app?.ways[0]?.name;
    const other =
      app?.instances === 'one-per-worktree'
        ? (yield* rowsAt(at)).find(
            (one) => one.app === what && one.way !== way && isUp(one),
          )
        : undefined;
    return other === undefined
      ? yield* instances.asked(at, what, way)
      : yield* refuse(
          `${what} runs the ${other.way} way here, and Scenarios need ${way}. Stop it, and play again.`,
        );
  });

const start = (
  { id, at, since, tree, rebuild }: Playing,
  what: ReadonlyArray<string>,
) =>
  Effect.gen(function* () {
    const instances = yield* Instances;
    const names = yield* Effect.forEach(what, (one) =>
      Effect.gen(function* () {
        const started = yield* instances.start({
          ...at,
          what: yield* asked(at, one),
          takeOver: false,
          rebuild,
          playedBy: { scenario: id, since, tree },
        });
        return started.map(({ name }) => name);
      }),
    );
    return yield* Effect.forEach(names.flat(), (name) => running(at, name), {
      concurrency: 'unbounded',
    });
  });

const stop = ({ id, at }: Playing, what: string) =>
  Effect.gen(function* () {
    const instances = yield* Instances;
    const { name } = yield* instances.named(at, what);
    const row = yield* rowOf(at, name);
    if (row?.scenario !== id)
      return yield* refuse(
        `${name} is not this Scenario’s own, so it can’t stop it.`,
      );
    yield* instances.stop({ ...at, what: { _tag: 'Instance', name } });
    return null;
  });

const openBrowser = (
  { id: scenario, at }: Playing,
  { on, kind }: Extract<ScenarioCall, { readonly _tag: 'OpenBrowser' }>,
) =>
  Effect.gen(function* () {
    const instances = yield* Instances;
    const browsers = yield* Browsers;
    const { id } = yield* instances.openBrowser({
      ...(yield* instances.named(at, on)),
      kind,
      scenario,
    });
    yield* Effect.timeoutOption(browsers.settle(id), LONGEST_OPEN);
    const page = yield* browsers.page(id);
    return { name: id, ...page.at };
  });

export const answer = (self: Self, playing: Playing) => (call: ScenarioCall) =>
  Effect.gen(function* () {
    const { id, at } = playing;
    const instances = yield* Instances;
    const now = yield* Clock.currentTimeMillis;
    switch (call._tag) {
      case 'Start':
        return yield* start(playing, call.what);
      case 'Stop':
        return yield* stop(playing, call.what);
      case 'OpenBrowser':
        return yield* openBrowser(playing, call);
      case 'ReadLog':
        return (yield* instances.log(yield* instances.named(at, call.name)))
          .text;
      case 'FindData':
        return yield* instances.data(yield* instances.named(at, call.name));
      case 'BeginStep':
        yield* self.send({ _tag: 'StepBegan', id, name: call.name, now });
        return null;
      case 'EndStep':
        yield* self.send({
          _tag: 'StepEnded',
          id,
          problem: call.problem,
          pictures: call.pictures,
          now,
        });
        return null;
    }
  }) satisfies Effect.Effect<
    ScenarioAnswers[ScenarioCall['_tag']],
    unknown,
    unknown
  >;
