import { readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Clock, Effect, Layer } from 'effect';
import type { Definition } from '@kestack/workbench';
import { InstanceRefused } from '../../../rpc/workbench/contract/index.js';
import { Builds } from '../../builds/contract/index.js';
import { Processes } from '../../processes/contract/index.js';
import { Projects } from '../../projects/contract/index.js';
import type { HeldWorktree } from '../../projects/contract/index.js';
import { Reader } from '../../reader/contract/index.js';
import { FlowSites } from '../contract/index.js';
import { keepNoted, makeFolder, notedIn, putInPlace, sitesIn } from './kept.js';

const FAKE = 'fake';
const LINES_OF_A_FAILURE = 40;

const slug = (name: string) =>
  name
    .toLowerCase()
    .replaceAll(/[^a-z0-9]+/g, '-')
    .replaceAll(/^-|-$/g, '');

const buildsWithFlows = ({ apps }: Definition) =>
  Object.entries(apps).flatMap(([id, { ways }]) => {
    const fake = ways.find(({ name }) => name === FAKE);
    return fake?.build !== undefined && fake.run._tag === 'StaticSite'
      ? [{ id, folder: fake.folder, build: fake.build }]
      : [];
  });

const lastLines = (log: string) =>
  readFileSync(log, 'utf8')
    .trimEnd()
    .split('\n')
    .slice(-LINES_OF_A_FAILURE)
    .join('\n');

export const flowSitesLayer = ({ path: base }: { readonly path: string }) =>
  Layer.effect(FlowSites)(
    Effect.gen(function* () {
      const builds = yield* Builds;
      const processes = yield* Processes;
      const projects = yield* Projects;
      const reader = yield* Reader;
      const placeOf = (at: Pick<HeldWorktree, 'project' | 'worktree'>) =>
        `${base}/${slug(at.project)}/${at.worktree}/`;
      const list = Effect.map(projects.list, (all) =>
        all.flatMap(({ id: project, worktrees }) =>
          worktrees.flatMap(({ id: worktree, path }) =>
            sitesIn(path).filter((site) =>
              site.path.startsWith(placeOf({ project, worktree })),
            ),
          ),
        ),
      );
      return FlowSites.of({
        list,
        noted: (site) => Effect.sync(() => notedIn(site)),
        flag: (site, flows) =>
          Effect.flatMap(Clock.currentTimeMillis, (at) =>
            Effect.sync(() => keepNoted(site, { flagged: { at, flows } })),
          ),
        keepTested: (site, tested) =>
          Effect.sync(() =>
            keepNoted(site, {
              tested: { ...notedIn(site).tested, ...tested },
            }),
          ),
        build: ({ at, app }) =>
          Effect.gen(function* () {
            const all = buildsWithFlows(
              yield* reader.read(join(at.path, 'workbench.ts')),
            );
            const found = all.find(({ id }) => id === app);
            if (found === undefined)
              return yield* new InstanceRefused({
                message: `${app} has no fake build to play flows in. These have: ${all.map(({ id }) => id).join(', ') || 'none'}.`,
              });
            const name = slug(app);
            const path = `${placeOf(at)}${name}/`;
            const { folder, next, log, hasSite } = makeFolder(at.path, name);
            const command = `${found.build} --base=${path} --outDir='${next}' --emptyOutDir`;
            const code = yield* builds
              .ifChanged({
                worktree: at.path,
                app: `flows/${name}`,
                from: JSON.stringify([command, found.folder]),
                rebuild: !hasSite(path),
                play: null,
              })(
                Effect.gen(function* () {
                  yield* Effect.sync(() => {
                    rmSync(next, { recursive: true, force: true });
                    writeFileSync(log, '');
                  });
                  const built = yield* processes.command({
                    command,
                    folder: join(at.path, found.folder),
                    env: {},
                    log,
                  });
                  if (built !== 0) return built;
                  const builtAt = yield* Clock.currentTimeMillis;
                  yield* Effect.sync(() =>
                    putInPlace(folder, {
                      app,
                      worktree: at.worktree,
                      path,
                      builtAt,
                    }),
                  );
                  return built;
                }),
              )
              .pipe(
                Effect.catchTag(
                  'ProcessFailed',
                  ({ message }) => new InstanceRefused({ message }),
                ),
              );
            const site = (yield* list).find((one) => one.folder === folder);
            return (code !== 0 && code !== 'Unchanged') || site === undefined
              ? yield* new InstanceRefused({
                  message: `${app} did not build.\n${lastLines(log)}`,
                })
              : site;
          }),
      });
    }),
  );
