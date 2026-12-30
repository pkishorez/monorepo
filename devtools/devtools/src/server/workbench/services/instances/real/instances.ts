import { existsSync, readFileSync, watch } from 'node:fs';
import { join, relative } from 'node:path';
import { stripVTControlCharacters } from 'node:util';
import {
  Clock,
  Effect,
  Layer,
  Option,
  Result,
  Semaphore,
  Struct,
} from 'effect';
import type { Definition } from '@kestack/workbench';
import { Runtime } from '@kestack/kabuki';
import {
  currentInstance,
  InstanceRefused,
  inUseText,
  isAskedFor,
  isOfTests,
  isUp,
  WorkbenchUnreadable,
} from '../../../rpc/workbench/contract/index.js';
import type {
  Asked,
  Browser,
  Instance as InstanceRow,
  InstanceAt,
  StartAsked,
} from '../../../rpc/workbench/contract/index.js';
import { Addresses } from '../../addresses/contract/index.js';
import { Browsers } from '../../browsers/contract/index.js';
import type { HeldBrowser } from '../../browsers/contract/index.js';
import type { Builds } from '../../builds/contract/index.js';
import type { Processes } from '../../processes/contract/index.js';
import { Projects } from '../../projects/contract/index.js';
import { Reader } from '../../reader/contract/index.js';
import { Secrets } from '../../secrets/contract/index.js';
import { Instances } from '../contract/index.js';
import type { InstancesCalls, PlayedBy } from '../contract/index.js';
import { Worktrees } from '../../worktrees/contract/index.js';
import { Workbench } from './actor-workbench/index.js';
import { appsIn, missingSecrets } from './apps.js';
import {
  endAfter,
  endLeft,
  isAsPlayed,
  isUsedByOthers,
  startedByTests,
  testsShown,
  usedAlso,
} from './for-tests.js';
import type { End, ForTests } from './for-tests.js';
import { dataIn, erase, instanceFolder, keep, keptIn, logIn } from './kept.js';
import type { Kept } from './kept.js';
import { hostFor } from './naming.js';
import type { App, Place } from './naming.js';
import { planFor, urlFor, wayNamed } from './plan.js';
import { toStart } from './to-start.js';
import type { ToStart } from './to-start.js';

const LONGEST_ANSWER = '1 minute';

const LOG_SHOWN = 400_000;

const LONGEST_PRINT = '30 seconds';

const printedIn = (file: string) =>
  existsSync(file) ? stripVTControlCharacters(readFileSync(file, 'utf8')) : '';

const lastPrinted = (file: string, pattern: string) => {
  const found = [...printedIn(file).matchAll(new RegExp(pattern, 'g'))].at(-1);
  return found === undefined ? null : (found[1] ?? found[0]);
};

const waitUntilPrinted = (file: string, pattern: string) =>
  Effect.callback<string>((resume) => {
    const look = () => {
      const found = lastPrinted(file, pattern);
      if (found === null) return;
      watching.close();
      resume(Effect.succeed(found));
    };
    const watching = watch(file, look);
    look();
    return Effect.sync(() => watching.close());
  });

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

const isOn = ({ status }: InstanceRow) =>
  status !== 'Stopped' && status !== 'Failed';

const browserRow = (
  { project, worktree }: Place,
  { name }: Kept,
  opened: HeldBrowser,
): Browser => ({
  ...Struct.omit(opened, ['folder']),
  project,
  worktree,
  instance: name,
});

const dataFolder = ({ path }: Place, { folder, data }: App['ways'][number]) =>
  data?._tag === 'Folder' ? join(path, folder, data.folder) : null;

const refuseInUse = (asked: ReadonlyArray<Kept>, holder?: string) => {
  const names = asked
    .filter((kept) => isUsedByOthers(kept, holder))
    .map(({ name }) => name);
  return names.length === 0 ? Effect.void : refuse(inUseText(names));
};

const make = ({ devtools, token }: InstancesOptions) =>
  Effect.gen(function* () {
    const services = yield* Effect.context<
      Addresses | Browsers | Builds | Processes | Secrets
    >();
    const projects = yield* Projects;
    const reader = yield* Reader;
    const secrets = yield* Secrets;
    const addresses = yield* Addresses;
    const browsers = yield* Browsers;
    const worktrees = yield* Worktrees;
    const { root } = yield* Runtime.scoped(Workbench, {
      layer: Layer.succeedContext(services),
    });
    const oneStart = yield* Semaphore.make(1);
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
        ...testsShown(kept),
      };
      if (held === undefined)
        return {
          ...at,
          status: 'Stopped',
          problem: null,
          address: null,
          placeName: null,
          uses: [],
        };
      const { state, model } = held;
      const { address, placeName, uses } = model.plan;
      const status =
        state._tag === 'Stopping' && state.next !== null
          ? 'Starting'
          : STATUS[state._tag];
      const isServing = status !== 'Stopped' && status !== 'Failed';
      return {
        ...at,
        status,
        problem: state._tag === 'Failed' ? state.problem : null,
        address: isServing && address !== null ? urlFor(address.host) : null,
        placeName,
        uses: isServing ? uses : [],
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

    const stopInstance = ({ folder }: Kept) =>
      Effect.all(
        [
          browsers.closeAll(folder),
          Effect.ignore(live(folder)?.operations.stop({}) ?? Effect.void),
        ],
        { concurrency: 'unbounded', discard: true },
      );

    const rekeep = (
      { path }: Place,
      { name, app, way, startedAt, tree }: Kept,
      tests: ForTests | null,
    ) => {
      keep(path, name, {
        app,
        way,
        startedAt,
        ...(tree === undefined ? {} : { tree }),
        ...(tests === null ? {} : { tests }),
      });
    };

    const removeInstance = (
      place: Place,
      kept: Kept,
      { withData }: { readonly withData: boolean },
    ) =>
      Effect.gen(function* () {
        const { folder, app, way } = kept;
        const { apps } = yield* definitionIn(place);
        yield* stopInstance(kept);
        yield* Effect.ignore(root.operations.forget({ folder }));
        const chosen = apps[app]?.ways.find(({ name }) => name === way);
        const data = chosen === undefined ? null : dataFolder(place, chosen);
        if (data !== null && withData) {
          if (relative(place.path, data).startsWith('..'))
            return yield* refuse(
              `Its data is outside this worktree, in ${data}, so it was not deleted.`,
            );
          yield* Effect.promise(() => erase(data));
        }
        yield* Effect.promise(() => erase(folder));
        return undefined;
      });

    const end = (place: Place, kept: Kept, how: End) => {
      switch (how._tag) {
        case 'Leave':
          return Effect.void;
        case 'Keep':
          return Effect.sync(() => rekeep(place, kept, how.tests));
        case 'Stop':
          return Effect.andThen(
            stopInstance(kept),
            Effect.sync(() => rekeep(place, kept, null)),
          );
        case 'Remove':
          return removeInstance(place, kept, how);
      }
    };

    const endEach = (how: (kept: Kept) => End) =>
      Effect.flatMap(places, (all) =>
        Effect.forEach(
          all.flatMap((place) =>
            keptIn(place.path).map((kept) => ({ place, kept })),
          ),
          ({ place, kept }) => Effect.ignore(end(place, kept, how(kept))),
          { concurrency: 'unbounded', discard: true },
        ),
      ).pipe(oneStart.withPermit);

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
      {
        takeOver,
        rebuild,
        tree,
        playedBy,
      }: Pick<StartAsked, 'takeOver' | 'rebuild'> & {
        readonly tree: string | null;
        readonly playedBy?: PlayedBy;
      },
    ) =>
      Effect.gen(function* () {
        const before = keptIn(place.path).find((one) => one.name === name);
        const wasUp = before !== undefined && isUp(row(place, before));
        if (
          playedBy !== undefined &&
          wasUp &&
          isAsPlayed(before, playedBy, rebuild)
        ) {
          rekeep(place, before, usedAlso(before, app, playedBy));
          return name;
        }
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
        const [other] = others.filter(
          ({ place: at }) => at.path !== place.path,
        );
        if (other !== undefined && !takeOver)
          return yield* refuse(
            `${host} is in use by ${other.kept.name} in ${other.place.project}/${other.place.worktree}. Only one can run at a time: stop it there, or take over.`,
          );
        const otherWays = keptIn(place.path)
          .filter(
            (kept) =>
              app.instances === 'one-per-worktree' &&
              kept.app === id &&
              kept.name !== name,
          )
          .map((kept) => ({ place, kept }));
        yield* refuseInUse([
          ...(before === undefined || playedBy !== undefined ? [] : [before]),
          ...[...others, ...otherWays].map(({ kept }) => kept),
        ]);
        yield* Effect.forEach(
          [...others, ...otherWays],
          ({ kept }) => stopInstance(kept),
          { concurrency: 'unbounded' },
        );
        const data = dataFolder(place, way);
        const tests =
          playedBy === undefined
            ? null
            : usedAlso(
                before ?? {},
                app,
                playedBy,
                startedByTests(before, {
                  isUp: wasUp,
                  hasData: data !== null && existsSync(data),
                }),
              );
        const folder = keep(place.path, name, {
          app: id,
          way: way.name,
          startedAt: yield* Clock.currentTimeMillis,
          ...(tree === null ? {} : { tree }),
          ...(tests === null ? {} : { tests }),
        });
        const rows = rowsIn(place);
        const plan = planFor({
          definition,
          place,
          id,
          app,
          way,
          name,
          folder,
          rebuild,
          play:
            playedBy === undefined
              ? null
              : { since: playedBy.since, tree: playedBy.tree },
          certificate: yield* addresses.certificate,
          devtools,
          token,
          current: (used) => currentInstance(rows, used),
        });
        if ((yield* root.operations.open({ folder, plan })) === 'Held')
          yield* live(folder)?.operations.start({ plan }) ?? Effect.void;
        return name;
      }).pipe(
        Effect.catchTag('Stopped', () => refuse('DevTools is stopping.')),
      );

    const at = (asked: InstanceAt) =>
      Effect.flatMap(placeAt(asked), (place) => {
        const all = keptIn(place.path);
        const kept = all.find(({ name }) => name === asked.name);
        return kept === undefined
          ? refuse(
              `There is no Instance ${asked.name} in ${asked.worktree}. There are: ${
                all.map(({ name }) => name).join(', ') || 'none yet'
              }.`,
            )
          : Effect.succeed({ place, kept });
      });

    const appsAt = (place: Place) =>
      Effect.gen(function* () {
        return appsIn(
          yield* definitionIn(place),
          place,
          yield* secrets.read(place.project),
        );
      });

    const askedFor: InstancesCalls['asked'] = (where, what, way) =>
      Effect.gen(function* () {
        const place = yield* placeAt(where);
        const apps = yield* appsAt(place);
        const rows = rowsIn(place);
        const app = apps.find(({ id }) => id === what);
        const asked: Asked | null =
          what === 'all'
            ? { _tag: 'All' }
            : app !== undefined
              ? {
                  _tag: 'App',
                  app: app.id,
                  way:
                    way ??
                    currentInstance(rows, app.id)?.way ??
                    app.ways[0]?.name ??
                    '',
                }
              : apps.some(({ group }) => group === what)
                ? { _tag: 'Group', group: what }
                : rows.some(({ name }) => name === what)
                  ? { _tag: 'Instance', name: what }
                  : null;
        if (asked === null)
          return yield* refuse(
            `There is no ${what} here. There are: all, ${[
              ...new Set([
                ...apps.flatMap(({ group }) => (group === null ? [] : [group])),
                ...apps.map(({ id }) => id),
                ...rows.map(({ name }) => name),
              ]),
            ].join(', ')}.`,
          );
        if (way !== undefined && asked._tag !== 'App')
          return yield* refuse('Only an app has a way to run it.');
        return asked;
      });

    yield* Effect.forkScoped(endEach(endLeft));

    return Instances.of({
      letGo: ({ holder, keepOpen }) =>
        endEach((kept) => endAfter(kept, holder, keepOpen)),
      apps: (asked) =>
        Effect.flatMap(
          Effect.mapError(
            placeAt(asked),
            ({ message }) =>
              new WorkbenchUnreadable({ file: asked.worktree, message }),
          ),
          appsAt,
        ),
      asked: askedFor,
      named: ({ project, worktree }, what) =>
        Effect.gen(function* () {
          const place = yield* placeAt({ project, worktree });
          const rows = rowsIn(place);
          const found =
            rows.find(({ name }) => name === what) ??
            currentInstance(rows, what);
          return found === null
            ? yield* refuse(`${what} was not started here.`)
            : { project, worktree, name: found.name };
        }),
      list: Effect.map(places, (all) => all.flatMap(rowsIn)),
      start: ({ project, worktree, what, ...how }) =>
        Effect.gen(function* () {
          const place = yield* placeAt({ project, worktree });
          const definition = yield* definitionIn(place);
          const asked = yield* toStart(definition, place, rowsIn(place), what);
          const tree =
            how.playedBy !== undefined
              ? how.playedBy.tree
              : Option.getOrNull(
                  yield* Effect.option(worktrees.tree(place.path)),
                );
          const started = yield* Effect.forEach(asked, (one) =>
            Effect.result(
              oneStart.withPermit(
                startOne(definition, place, one, { ...how, tree }),
              ),
            ),
          );
          const refused = started.find(Result.isFailure);
          if (refused !== undefined) return yield* refused.failure;
          const names = started
            .filter(Result.isSuccess)
            .map(({ success }) => success);
          return rowsIn(place).filter(({ name }) => names.includes(name));
        }),
      stop: ({ project, worktree, what, holder }) =>
        Effect.gen(function* () {
          const place = yield* placeAt({ project, worktree });
          const asked = keptIn(place.path).filter((kept) =>
            isAskedFor(what, kept),
          );
          yield* refuseInUse(asked, holder);
          const names = asked
            .filter((kept) => isOn(row(place, kept)))
            .map(({ name }) => name);
          yield* Effect.forEach(asked, stopInstance, {
            concurrency: 'unbounded',
            discard: true,
          });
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
          yield* refuseInUse(removed);
          yield* Effect.forEach(
            removed,
            (one) => removeInstance(place, one, { withData: true }),
            { discard: true },
          );
          return removed.map(({ name }) => rowId(place, name));
        }),
      browsers: Effect.gen(function* () {
        const opened = yield* browsers.list;
        return (yield* places).flatMap((place) =>
          keptIn(place.path).flatMap((kept) =>
            opened
              .filter(({ folder }) => folder === kept.folder)
              .map((one) => browserRow(place, kept, one)),
          ),
        );
      }),
      openBrowser: (asked) =>
        Effect.gen(function* () {
          const { place, kept } = yield* at(asked);
          const held = live(kept.folder);
          if (held === undefined || held.state._tag !== 'Running')
            return yield* refuse(
              `${asked.name} is not running. Start it first.`,
            );
          const { webApp, address, placeName } = held.model.plan;
          if (webApp === null || address === null)
            return yield* refuse(
              `${asked.name} is not a web app. A program that is one says serves: 'web-app' in workbench.ts.`,
            );
          const opened = yield* browsers.open({
            folder: webApp.folder,
            name: placeName,
            kind: asked.kind,
            address: urlFor(address.host),
            port: address.port,
            scenario: asked.scenario ?? null,
          });
          return browserRow(place, kept, opened);
        }),
      closeBrowser: (id) =>
        Effect.gen(function* () {
          const found = (yield* browsers.list).find((one) => one.id === id);
          if (found === undefined) return;
          const on = (yield* places)
            .flatMap(({ path }) => keptIn(path))
            .find(({ folder }) => folder === found.folder);
          if (isOfTests(found, testsShown(on ?? {})))
            return yield* refuse(inUseText([id]));
          yield* browsers.close(id);
        }),
      settle: (asked) =>
        at(asked).pipe(
          Effect.flatMap(
            ({ kept }) =>
              live(kept.folder)?.operations.settle({}) ?? Effect.void,
          ),
          Effect.ignore,
        ),
      answers: (asked) =>
        at(asked).pipe(
          Effect.flatMap(({ kept }) =>
            Effect.gen(function* () {
              const held = live(kept.folder);
              yield* held?.operations.answer({}) ?? Effect.void;
              return held?.state._tag === 'Running';
            }),
          ),
          Effect.timeout(LONGEST_ANSWER),
          Effect.orElseSucceed(() => false),
        ),
      data: (asked) =>
        Effect.gen(function* () {
          const { place, kept } = yield* at(asked);
          const definition = yield* definitionIn(place);
          const way = definition.apps[kept.app]?.ways.find(
            ({ name }) => name === kept.way,
          );
          if (way?.data === undefined)
            return yield* refuse(`${asked.name} keeps no data.`);
          return way.data._tag === 'Env'
            ? dataIn(kept.folder)
            : join(place.path, way.folder, way.data.folder);
        }),
      printed: (asked, pattern) =>
        Effect.flatMap(at(asked), ({ kept }) =>
          waitUntilPrinted(logIn(kept.folder), pattern).pipe(
            Effect.timeoutOption(LONGEST_PRINT),
            Effect.flatMap(
              Option.match({
                onNone: () =>
                  refuse(`${asked.name} did not print ${pattern} in time.`),
                onSome: Effect.succeed,
              }),
            ),
          ),
        ),
      log: (asked) =>
        Effect.map(at(asked), ({ kept }) => {
          const printed = printedIn(logIn(kept.folder));
          return { text: printed.slice(-LOG_SHOWN), end: printed.length };
        }),
    });
  });

export interface InstancesOptions {
  readonly devtools: string;
  readonly token: string | null;
}

export const instancesLayer = (options: InstancesOptions) =>
  Layer.effect(Instances)(make(options));
