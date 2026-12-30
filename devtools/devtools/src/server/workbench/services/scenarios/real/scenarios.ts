import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { availableParallelism, totalmem } from 'node:os';
import { join } from 'node:path';
import { Clock, Effect, Layer, Option, Schema, Struct } from 'effect';
import { Runtime } from '@kestack/kabuki';
import { stepPicturePath } from '../../../http/scenarios/contract/index.js';
import {
  InstanceRefused,
  ScenarioRun,
  WorkbenchUnreadable,
} from '../../../rpc/workbench/contract/index.js';
import type {
  Scenario,
  WorktreeAt,
} from '../../../rpc/workbench/contract/index.js';
import { Player } from '../../player/contract/index.js';
import { Projects } from '../../projects/contract/index.js';
import { Reader } from '../../reader/contract/index.js';
import type { Stage } from '../../stage/contract/index.js';
import { Worktrees } from '../../worktrees/contract/index.js';
import { Scenarios } from '../contract/index.js';
import {
  runFileIn,
  Scenarios as ScenariosActor,
} from './actor-scenarios/index.js';
import type { Chosen } from './actor-scenarios/index.js';

const BY_CORES = Math.floor(availableParallelism() / 3);
const BY_MEMORY = Math.floor(totalmem() / (5 * 1024 ** 3));
const MOST_AT_ONCE = Math.min(6, Math.max(2, Math.min(BY_CORES, BY_MEMORY)));

const PICTURE = /^\d+-\d+\.png$/;

const SCENARIO = /^[\w-]+$/;

interface Place extends WorktreeAt {
  readonly path: string;
}

const decodeRun = Schema.decodeUnknownOption(
  Schema.fromJsonString(ScenarioRun),
);

const refuse = (message: string) =>
  Effect.fail(new InstanceRefused({ message }));

const runId = ({ project, worktree }: WorktreeAt, scenario: string) =>
  `${project}/${worktree}/${scenario}`;

const root = (path: string) => join(path, '.workbench', 'scenarios');

const sectionName = ({ group, section }: Scenario) => `${group}/${section.id}`;

const namesToAsk = (one: Scenario) => [one.group, sectionName(one), one.id];

const waitingRun = ({
  id,
  project,
  worktree,
  scenario,
  name,
  since,
}: Chosen): ScenarioRun => ({
  id,
  project,
  worktree,
  scenario,
  name,
  status: 'Waiting',
  problem: null,
  askedAt: since,
  startedAt: null,
  endedAt: null,
  steps: [],
});

const withAddresses = (run: ScenarioRun): ScenarioRun => ({
  ...run,
  steps: run.steps.map((step) => ({
    ...step,
    pictures: step.pictures.map(({ file, ...picture }) => ({
      file: stepPicturePath(run.id, file, run.startedAt ?? 0),
      ...picture,
    })),
  })),
});

const make = Effect.gen(function* () {
  const services = yield* Effect.context<Stage>();
  const projects = yield* Projects;
  const reader = yield* Reader;
  const player = yield* Player;
  const worktrees = yield* Worktrees;
  const { root: actor } = yield* Runtime.scoped(ScenariosActor, {
    input: { limit: MOST_AT_ONCE },
    layer: Layer.succeedContext(services),
  });

  const places = Effect.map(projects.list, (listed) =>
    listed.flatMap(({ id, worktrees }) =>
      worktrees.map((worktree): Place => ({
        project: id,
        worktree: worktree.id,
        path: worktree.path,
      })),
    ),
  );

  const findPlace = ({ project, worktree }: WorktreeAt) =>
    Effect.map(places, (all) =>
      all.find((one) => one.project === project && one.worktree === worktree),
    );

  const placeAt = ({ project, worktree }: WorktreeAt) =>
    Effect.flatMap(findPlace({ project, worktree }), (found) =>
      found === undefined
        ? refuse(`There is no worktree ${worktree} in ${project}.`)
        : Effect.succeed(found),
    );

  const describedIn = ({ path }: Place) => {
    const file = join(path, 'workbench.ts');
    return existsSync(file)
      ? Effect.map(reader.read(file), ({ scenarios }) => scenarios ?? null)
      : Effect.succeed(null);
  };

  const scenariosIn = (place: Place) =>
    Effect.gen(function* () {
      const all = yield* Effect.forEach(
        Object.entries((yield* describedIn(place)) ?? {}),
        ([group, file]) =>
          Effect.map(player.list(join(place.path, file)), (listed) =>
            listed.map((one) => ({ ...one, group, file })),
          ),
        { concurrency: 'unbounded' },
      );
      const byId = new Map<string, string>();
      for (const { id, file } of all.flat()) {
        const other = byId.get(id);
        if (other !== undefined)
          return yield* new WorkbenchUnreadable({
            file: join(place.path, 'workbench.ts'),
            message: `Two Scenarios are named ${id}: in ${other} and in ${file}.`,
          });
        byId.set(id, file);
      }
      return all.flat();
    });

  const keptRun = (place: Place, scenario: string) => {
    const file = runFileIn(join(root(place.path), scenario));
    if (!existsSync(file)) return [];
    const { project, worktree } = place;
    return Option.toArray(
      Option.map(decodeRun(readFileSync(file, 'utf8')), (run) => ({
        ...run,
        id: runId(place, scenario),
        project,
        worktree,
      })),
    );
  };

  const keptRuns = (place: Place) =>
    !existsSync(root(place.path))
      ? []
      : readdirSync(root(place.path)).flatMap((scenario) =>
          keptRun(place, scenario),
        );

  const liveRuns = (): ReadonlyArray<ScenarioRun> => {
    const { model, state } = actor;
    const waiting = model.waiting.map(waitingRun);
    if (state._tag === 'Idle') return waiting;
    return [...state.runs, ...waiting];
  };

  const runs = Effect.map(places, (all) => {
    const live = liveRuns();
    const recent = actor.model.ended.filter(
      ({ id }) => !live.some((one) => one.id === id),
    );
    const known = new Set([...live, ...recent].map(({ id }) => id));
    return [
      ...live,
      ...recent,
      ...all.flatMap(keptRuns).filter(({ id }) => !known.has(id)),
    ].map(withAddresses);
  });

  const runsWith = (ids: ReadonlyArray<string>) =>
    Effect.map(runs, (all) => all.filter(({ id }) => ids.includes(id)));

  const folder = (run: string) =>
    Effect.flatMap(places, (all) => {
      const scenario = run.split('/').at(-1) ?? '';
      const place = all.find((one) => runId(one, scenario) === run);
      return place === undefined || !SCENARIO.test(scenario)
        ? refuse(`There is no run ${run}.`)
        : Effect.succeed(join(root(place.path), scenario));
    });

  return Scenarios.of({
    list: (at) =>
      Effect.flatMap(findPlace(at), (place) =>
        place === undefined
          ? Effect.succeed([])
          : Effect.map(scenariosIn(place), (all) =>
              all.map(Struct.omit(['file', 'setups', 'isAlone'])),
            ),
      ),
    runs,
    play: ({
      project,
      worktree,
      scenarios: wanted,
      rebuild,
      clean,
      keepOpen,
    }) =>
      Effect.gen(function* () {
        const place = yield* placeAt({ project, worktree });
        const described = yield* describedIn(place);
        if (described === null)
          return yield* refuse(
            `${worktree}’s workbench.ts names no scenarios.`,
          );
        const all = yield* scenariosIn(place);
        const unknown = wanted.filter(
          (what) => !all.some((one) => namesToAsk(one).includes(what)),
        );
        if (unknown.length > 0)
          return yield* refuse(
            `There is no Scenario ${unknown.join(', ')}. There are: ${[...new Set(all.flatMap(namesToAsk))].join(', ')}.`,
          );
        const asked = all.filter((one) =>
          namesToAsk(one).some((name) => wanted.includes(name)),
        );
        const since = yield* Clock.currentTimeMillis;
        const tree = Option.getOrNull(
          yield* Effect.option(worktrees.tree(place.path)),
        );
        const lastDuration = new Map(
          keptRuns(place)
            .filter(
              ({ startedAt, endedAt }) =>
                startedAt !== null && endedAt !== null,
            )
            .map(({ scenario, startedAt, endedAt }) => [
              scenario,
              (endedAt ?? 0) - (startedAt ?? 0),
            ]),
        );
        const chosen = asked
          .toSorted(
            (a, b) =>
              (lastDuration.get(b.id) ?? 0) - (lastDuration.get(a.id) ?? 0),
          )
          .map(({ id, name, file, group, setups, isAlone }): Chosen => ({
            id: runId(place, id),
            project,
            worktree,
            scenario: id,
            name,
            path: place.path,
            file,
            folder: join(root(place.path), id),
            since,
            tree,
            rebuild,
            setups,
            isAlone: isAlone || clean === true,
            oneByOne: clean === true,
            play: `${runId(place, group)}.${since.toString(36)}`,
            keepOpen: keepOpen === true,
          }));
        yield* Effect.catchTag(
          actor.operations.play({ chosen }),
          'Stopped',
          () => refuse('DevTools is stopping.'),
        );
        return yield* runsWith(asked.map(({ id }) => runId(place, id)));
      }),
    stop: Effect.gen(function* () {
      const ids = liveRuns()
        .filter(({ endedAt }) => endedAt === null)
        .map(({ id }) => id);
      yield* Effect.ignore(actor.operations.stop({}));
      return yield* runsWith(ids);
    }),
    settle: (ids) => Effect.ignore(actor.operations.settle({ runs: ids })),
    folder,
    picture: ({ run, file }) =>
      Effect.flatMap(folder(run), (at) =>
        PICTURE.test(file) && existsSync(join(at, file))
          ? Effect.succeed(join(at, file))
          : refuse(`There is no picture ${file}.`),
      ),
  });
});

export const scenariosLayer = Layer.effect(Scenarios)(make);
