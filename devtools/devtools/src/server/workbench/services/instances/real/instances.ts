import { existsSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { stripVTControlCharacters } from 'node:util';
import { Clock, Effect, Layer, Result } from 'effect';
import type { Definition } from '@kestack/workbench';
import { Runtime } from '@kestack/kabuki';
import {
  currentInstance,
  InstanceRefused,
  WorkbenchUnreadable,
} from '../../../rpc/workbench/contract/index.js';
import type {
  Asked,
  Instance as InstanceRow,
  InstanceAt,
  StartAsked,
} from '../../../rpc/workbench/contract/index.js';
import { Addresses } from '../../addresses/contract/index.js';
import type { Builds } from '../../builds/contract/index.js';
import type { Processes } from '../../processes/contract/index.js';
import { Projects } from '../../projects/contract/index.js';
import { Reader } from '../../reader/contract/index.js';
import { Secrets } from '../../secrets/contract/index.js';
import { Instances } from '../contract/index.js';
import { Workbench } from './actor-workbench/index.js';
import { appsIn, missingSecrets } from './apps.js';
import { erase, instanceFolder, keep, keptIn, logIn } from './kept.js';
import type { Kept } from './kept.js';
import { hostFor } from './naming.js';
import type { Place } from './naming.js';
import { planFor, urlFor, wayNamed } from './plan.js';
import { toStart } from './to-start.js';
import type { ToStart } from './to-start.js';

const LOG_SHOWN = 400_000;

const refuse = (message: string) =>
  Effect.fail(new InstanceRefused({ message }));

const rowId = ({ project, worktree }: Place, name: string) =>
  `${project}/${worktree}/${name}`;

const STATUS = {
  Building: 'Starting',
  Running: 'Running',
  Stopping: 'Stopping',
  Stopped: 'Stopped',
  Failed: 'Failed',
} as const;

const make = Effect.gen(function* () {
  const services = yield* Effect.context<
    Addresses | Builds | Processes | Secrets
  >();
  const projects = yield* Projects;
  const reader = yield* Reader;
  const secrets = yield* Secrets;
  const addresses = yield* Addresses;
  const { root } = yield* Runtime.scoped(Workbench, {
    layer: Layer.succeedContext(services),
  });
  const live = (folder: string) => root.child('instances', folder);

  const row = (place: Place, kept: Kept): InstanceRow => {
    const held = live(kept.folder);
    const { name, app, way, startedAt } = kept;
    const at = {
      id: rowId(place, name),
      project: place.project,
      worktree: place.worktree,
      name,
      app,
      way,
      startedAt,
    };
    if (held === undefined)
      return {
        ...at,
        status: 'Stopped',
        problem: null,
        address: null,
        uses: [],
      };
    const { state, model } = held;
    const { address, uses } = model.plan;
    const status =
      state._tag === 'Stopping' && state.next !== null
        ? 'Starting'
        : STATUS[state._tag];
    const isOn = status !== 'Stopped' && status !== 'Failed';
    return {
      ...at,
      status,
      problem: state._tag === 'Failed' ? state.problem : null,
      address: isOn && address !== null ? urlFor(address.host) : null,
      uses: isOn ? uses : [],
    };
  };

  const rowsIn = (place: Place) =>
    keptIn(place.path).map((kept) => row(place, kept));

  const places = Effect.map(projects.list, (listed) =>
    listed.flatMap(({ id, worktrees }) =>
      worktrees.map((worktree): Place => ({
        project: id,
        worktree: worktree.id,
        path: worktree.path,
      })),
    ),
  );

  const placeAt = ({
    project,
    worktree,
  }: Pick<InstanceAt, 'project' | 'worktree'>) =>
    Effect.flatMap(places, (all) => {
      const found = all.find(
        (place) => place.project === project && place.worktree === worktree,
      );
      return found === undefined
        ? refuse(`There is no worktree ${worktree} in ${project}.`)
        : Effect.succeed(found);
    });

  const definitionIn = ({ path, worktree }: Place) => {
    const file = join(path, 'workbench.ts');
    return existsSync(file)
      ? reader.read(file)
      : Effect.fail(
          new WorkbenchUnreadable({
            file,
            message: `${worktree} has no workbench.ts.`,
          }),
        );
  };

  const stopFolder = (folder: string) => {
    const held = live(folder);
    return held === undefined
      ? Effect.void
      : Effect.ignore(held.operations.stop({}));
  };

  const othersWithAddress = (folder: string, host: string) =>
    Effect.map(places, (all) =>
      all.flatMap((place) =>
        keptIn(place.path)
          .filter((kept) => {
            const held = live(kept.folder);
            return (
              kept.folder !== folder &&
              held?.model.plan.address?.host === host &&
              held.state._tag !== 'Stopped' &&
              held.state._tag !== 'Failed'
            );
          })
          .map((kept) => ({ place, kept })),
      ),
    );

  const startOne = (
    definition: Definition,
    place: Place,
    { id, app, way: wayName, name }: ToStart,
    takeOver: boolean,
  ) =>
    Effect.gen(function* () {
      const way = wayNamed(app, wayName);
      const missing = missingSecrets(way, yield* secrets.read(place.project));
      if (missing.length > 0)
        return yield* refuse(
          `${app.name} needs ${missing.join(' and ')}. Enter them on its page in DevTools.`,
        );
      const host = hostFor(place, app, way, name);
      const folderNow = instanceFolder(place.path, name);
      const others =
        host === null ? [] : yield* othersWithAddress(folderNow, host);
      const [other] = others.filter(({ place: at }) => at.path !== place.path);
      if (other !== undefined && !takeOver)
        return yield* refuse(
          `${host} is in use by ${other.kept.name} in ${other.place.project}/${other.place.worktree}. Only one can run at a time: stop it there, or take over.`,
        );
      const otherWays = keptIn(place.path).filter(
        (kept) =>
          app.instances === 'one-per-worktree' &&
          kept.app === id &&
          kept.name !== name,
      );
      yield* Effect.forEach(
        [...others.map(({ kept }) => kept), ...otherWays],
        ({ folder }) => stopFolder(folder),
        { concurrency: 'unbounded' },
      );
      const folder = keep(place.path, name, {
        app: id,
        way: way.name,
        startedAt: yield* Clock.currentTimeMillis,
      });
      const rows = rowsIn(place);
      const plan = planFor({
        definition,
        place,
        app,
        way,
        name,
        folder,
        certificate: yield* addresses.certificate,
        current: (used) => currentInstance(rows, used),
      });
      if ((yield* root.operations.open({ folder, plan })) === 'Held')
        yield* live(folder)?.operations.start({ plan }) ?? Effect.void;
      return name;
    }).pipe(Effect.catchTag('Stopped', () => refuse('DevTools is stopping.')));

  const toStop = (place: Place, asked: Asked) => {
    const rows = rowsIn(place).filter(
      ({ status }) => status !== 'Stopped' && status !== 'Failed',
    );
    if (asked._tag === 'All') return Effect.succeed(rows);
    if (asked._tag === 'Instance')
      return Effect.succeed(rows.filter(({ name }) => name === asked.name));
    if (asked._tag === 'App')
      return Effect.succeed(rows.filter(({ app }) => app === asked.app));
    return Effect.succeed(
      rows.filter(({ app }) => app.startsWith(`${asked.group}/`)),
    );
  };

  const at = (asked: InstanceAt) =>
    Effect.flatMap(placeAt(asked), (place) => {
      const kept = keptIn(place.path).find(({ name }) => name === asked.name);
      return kept === undefined
        ? refuse(`There is no Instance ${asked.name} in ${asked.worktree}.`)
        : Effect.succeed({ place, kept });
    });

  return Instances.of({
    apps: (asked) =>
      Effect.gen(function* () {
        const place = yield* Effect.mapError(
          placeAt(asked),
          ({ message }) =>
            new WorkbenchUnreadable({ file: asked.worktree, message }),
        );
        return appsIn(
          yield* definitionIn(place),
          place,
          yield* secrets.read(place.project),
        );
      }),
    list: Effect.map(places, (all) => all.flatMap(rowsIn)),
    start: ({ project, worktree, what, takeOver }: StartAsked) =>
      Effect.gen(function* () {
        const place = yield* placeAt({ project, worktree });
        const definition = yield* definitionIn(place);
        const asked = yield* toStart(definition, place, rowsIn(place), what);
        const started = yield* Effect.forEach(asked, (one) =>
          Effect.result(startOne(definition, place, one, takeOver)),
        );
        const refused = started.find(Result.isFailure);
        if (refused !== undefined) return yield* refused.failure;
        const names = started
          .filter(Result.isSuccess)
          .map(({ success }) => success);
        return rowsIn(place).filter(({ name }) => names.includes(name));
      }),
    stop: ({ project, worktree, what }) =>
      Effect.gen(function* () {
        const place = yield* placeAt({ project, worktree });
        const rows = yield* toStop(place, what);
        yield* Effect.forEach(
          rows,
          ({ name }) => stopFolder(instanceFolder(place.path, name)),
          { concurrency: 'unbounded' },
        );
        const names = rows.map(({ name }) => name);
        return rowsIn(place).filter(({ name }) => names.includes(name));
      }),
    remove: (asked) =>
      Effect.gen(function* () {
        const { place, kept } = yield* at(asked);
        const definition = yield* definitionIn(place);
        const app = definition.apps[kept.app];
        const removed =
          app?.instances === 'one-per-worktree'
            ? keptIn(place.path).filter((one) => one.app === kept.app)
            : [kept];
        yield* Effect.forEach(
          removed,
          ({ folder, way }) =>
            Effect.gen(function* () {
              yield* stopFolder(folder);
              yield* Effect.ignore(root.operations.forget({ folder }));
              const chosen = app?.ways.find(({ name }) => name === way);
              if (chosen?.data?._tag === 'Folder') {
                const data = join(
                  place.path,
                  chosen.folder,
                  chosen.data.folder,
                );
                if (relative(place.path, data).startsWith('..'))
                  return yield* refuse(
                    `Its data is outside this worktree, in ${data}, so it was not deleted.`,
                  );
                yield* Effect.sync(() => erase(data));
              }
              yield* Effect.sync(() => erase(folder));
              return undefined;
            }),
          { discard: true },
        );
        return removed.map(({ name }) => rowId(place, name));
      }),
    settle: (asked) =>
      at(asked).pipe(
        Effect.flatMap(
          ({ kept }) => live(kept.folder)?.operations.settle({}) ?? Effect.void,
        ),
        Effect.ignore,
      ),
    log: (asked) =>
      Effect.map(at(asked), ({ kept }) => {
        const file = logIn(kept.folder);
        const printed = existsSync(file)
          ? stripVTControlCharacters(readFileSync(file, 'utf8'))
          : '';
        return { text: printed.slice(-LOG_SHOWN), end: printed.length };
      }),
  });
});

export const instancesLayer = Layer.effect(Instances)(make);
