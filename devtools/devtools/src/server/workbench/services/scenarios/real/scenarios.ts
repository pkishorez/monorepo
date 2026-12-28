import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Effect, Layer, Option, Schema } from 'effect';
import { Runtime } from '@kestack/kabuki';
import { stepPicturePath } from '../../../http/scenarios/contract/index.js';
import {
  InstanceRefused,
  ScenarioRun,
  WorkbenchUnreadable,
} from '../../../rpc/workbench/contract/index.js';
import type { WorktreeAt } from '../../../rpc/workbench/contract/index.js';
import type { Addresses } from '../../addresses/contract/index.js';
import type { Browsers } from '../../browsers/contract/index.js';
import type { Builds } from '../../builds/contract/index.js';
import { Copies } from '../../copies/contract/index.js';
import type { Instances } from '../../instances/contract/index.js';
import { Player } from '../../player/contract/index.js';
import type { Processes } from '../../processes/contract/index.js';
import { Projects } from '../../projects/contract/index.js';
import { Reader } from '../../reader/contract/index.js';
import { Scenarios } from '../contract/index.js';
import {
  runFileIn,
  Scenarios as ScenariosActor,
} from './actor-scenarios/index.js';
import type { Batch, Chosen } from './actor-scenarios/index.js';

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

const waitingRun = ({
  id,
  project,
  worktree,
  scenario,
  name,
}: Chosen): ScenarioRun => ({
  id,
  project,
  worktree,
  scenario,
  name,
  status: 'Waiting',
  problem: null,
  startedAt: null,
  endedAt: null,
  steps: [],
  copy: null,
});

const withAddresses = (run: ScenarioRun): ScenarioRun => ({
  ...run,
  steps: run.steps.map((step) => ({
    ...step,
    pictures: step.pictures.map((file) =>
      stepPicturePath(run.id, file, run.startedAt ?? 0),
    ),
  })),
});

const make = Effect.gen(function* () {
  const services = yield* Effect.context<
    | Addresses
    | Browsers
    | Builds
    | Copies
    | Instances
    | Player
    | Processes
    | Projects
  >();
  const projects = yield* Projects;
  const reader = yield* Reader;
  const player = yield* Player;
  const copies = yield* Copies;
  const { root: actor } = yield* Runtime.scoped(ScenariosActor, {
    layer: Layer.succeedContext(services),
  });

  const places = Effect.map(projects.list, (listed) =>
    listed.flatMap(({ id, worktrees }) =>
      worktrees
        .filter(({ path }) => !copies.isCopy(path))
        .map((worktree): Place => ({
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
        ? refuse(
            `There is no worktree ${worktree} in ${project} with Scenarios.`,
          )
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
      const described = yield* describedIn(place);
      const all = yield* Effect.forEach(
        Object.entries(described?.groups ?? {}),
        ([group, { folder, together = false }]) =>
          Effect.map(player.list(join(place.path, folder)), (listed) =>
            listed.map((one) => ({ ...one, group, folder, together })),
          ),
        { concurrency: 'unbounded' },
      );
      const byId = new Map<string, string>();
      for (const { id, folder } of all.flat()) {
        const other = byId.get(id);
        if (other !== undefined)
          return yield* new WorkbenchUnreadable({
            file: join(place.path, 'workbench.ts'),
            message: `Two Scenarios are named ${id}: in ${other} and in ${folder}.`,
          });
        byId.set(id, folder);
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
    const waiting = model.waiting
      .flatMap(({ chosen }) => chosen)
      .map(waitingRun);
    if (state._tag === 'Idle') return waiting;
    if (state._tag === 'Playing') return [...state.runs, ...waiting];
    const preparing = state.batch.chosen.map((one): ScenarioRun => ({
      ...waitingRun(one),
      status: 'Preparing',
      startedAt: state.startedAt,
    }));
    return [...preparing, ...waiting];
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
              all.map(({ id, name, group }) => ({ id, name, group })),
            ),
      ),
    runs,
    play: ({ project, worktree, scenarios: wanted, rebuild }) =>
      Effect.gen(function* () {
        const place = yield* placeAt({ project, worktree });
        const described = yield* describedIn(place);
        if (described === null)
          return yield* refuse(
            `${worktree}’s workbench.ts names no scenarios.`,
          );
        const all = yield* scenariosIn(place);
        const unknown = wanted.filter(
          (what) => !all.some(({ id, group }) => id === what || group === what),
        );
        if (unknown.length > 0)
          return yield* refuse(
            `There is no Scenario ${unknown.join(', ')}. There are: ${[...new Set(all.map(({ group }) => group)), ...all.map(({ id }) => id)].join(', ')}.`,
          );
        const commit = yield* copies.take(place.path);
        const asked = all.filter(
          ({ id, group }) => wanted.includes(id) || wanted.includes(group),
        );
        const chosenFor = ({ id, name, folder }: (typeof asked)[number]) =>
          ({
            id: runId(place, id),
            project,
            worktree,
            scenario: id,
            name,
            path: place.path,
            file: join(folder, `${id}.ts`),
            prepare: described.prepare ?? null,
            commit,
            copy: copies.folderFor({ project, worktree }),
            folder: join(root(place.path), id),
          }) satisfies Chosen;
        const batches = Object.entries(described.groups).flatMap(
          ([name, { together = false }]): ReadonlyArray<Batch> => {
            const [first, ...rest] = asked
              .filter(({ group }) => group === name)
              .map(chosenFor);
            if (first === undefined) return [];
            return together
              ? [{ together, rebuild, chosen: [first, ...rest] }]
              : [first, ...rest].map((one) => ({
                  together,
                  rebuild,
                  chosen: [one],
                }));
          },
        );
        yield* Effect.catchTag(
          actor.operations.play({ batches }),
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
