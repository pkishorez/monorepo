import { Clock, Effect } from 'effect';
import type {
  ScenarioAnswers,
  ScenarioCall,
} from '@kestack/workbench/scenario';
import type { SelfOf } from '@kestack/kabuki/types';
import { InstanceRefused } from '../../../../../rpc/workbench/contract/index.js';
import type { WorktreeAt } from '../../../../../rpc/workbench/contract/index.js';
import { Browsers } from '../../../../browsers/contract/index.js';
import { Instances } from '../../../../instances/contract/index.js';
import type { ScenariosShape } from '../shape.js';

type Self = SelfOf<typeof ScenariosShape>;

interface Playing {
  readonly id: string;
  readonly at: WorktreeAt;
  readonly together: boolean;
  readonly onOpened: (browser: string) => void;
}

const LONGEST_START = '15 minutes';
const LONGEST_OPEN = '5 minutes';
const LINES_OF_A_FAILURE = 40;

const refuse = (message: string) =>
  Effect.fail(new InstanceRefused({ message }));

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
    const row = (yield* instances.list).find(
      (one) =>
        one.project === at.project &&
        one.worktree === at.worktree &&
        one.name === name,
    );
    return { name, address: row?.address ?? null };
  });

const start = ({ at, together }: Playing, what: ReadonlyArray<string>) =>
  Effect.gen(function* () {
    const instances = yield* Instances;
    const names = yield* Effect.forEach(what, (one) =>
      Effect.gen(function* () {
        const started = yield* instances.start({
          ...at,
          what: yield* instances.asked(at, one),
          takeOver: false,
          rebuild: false,
          leaveRunning: together,
        });
        return started.map(({ name }) => name);
      }),
    );
    return yield* Effect.forEach(names.flat(), (name) => running(at, name), {
      concurrency: 'unbounded',
    });
  });

const openBrowser = ({ at, onOpened }: Playing, on: string) =>
  Effect.gen(function* () {
    const instances = yield* Instances;
    const browsers = yield* Browsers;
    const { id } = yield* instances.openBrowser({
      ...(yield* instances.named(at, on)),
      isNew: true,
    });
    onOpened(id);
    yield* Effect.timeoutOption(browsers.settle(id), LONGEST_OPEN);
    const page = yield* browsers.page(id);
    return { name: id, ...(yield* page.at) };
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
        yield* instances.stop({
          ...at,
          what: yield* instances.asked(at, call.what),
        });
        return null;
      case 'OpenBrowser':
        return yield* openBrowser(playing, call.on);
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
