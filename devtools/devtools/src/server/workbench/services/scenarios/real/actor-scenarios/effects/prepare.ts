import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { Cause, Clock, Effect } from 'effect';
import type { SelfOf } from '@kestack/kabuki/types';
import { InstanceRefused } from '../../../../../rpc/workbench/contract/index.js';
import { Copies } from '../../../../copies/contract/index.js';
import { Instances } from '../../../../instances/contract/index.js';
import { Processes } from '../../../../processes/contract/index.js';
import { Projects } from '../../../../projects/contract/index.js';
import type { Chosen, ScenariosShape } from '../shape.js';

type Self = SelfOf<typeof ScenariosShape>;

const copyListed = ({ project, copy }: Chosen) =>
  Effect.gen(function* () {
    const { list } = yield* Projects;
    return (yield* list)
      .find(({ id }) => id === project)
      ?.worktrees.find(({ path }) => path === copy)?.id;
  });

const deleteEverythingIn = (project: string, worktree: string) =>
  Effect.gen(function* () {
    const instances = yield* Instances;
    const here = (yield* instances.list).filter(
      (one) => one.project === project && one.worktree === worktree,
    );
    yield* Effect.forEach(
      here,
      ({ name }) => instances.remove({ project, worktree, name }),
      { concurrency: 'unbounded', discard: true },
    );
  });

const emptied = (folder: string, log: string) =>
  Effect.sync(() => {
    rmSync(folder, { recursive: true, force: true });
    mkdirSync(folder, { recursive: true });
    writeFileSync(join(dirname(dirname(folder)), '.gitignore'), '*\n');
    writeFileSync(log, '');
  });

const madeReady = (chosen: Chosen) =>
  Effect.gen(function* () {
    const { project, path, commit, copy, folder, prepare: command } = chosen;
    const log = join(folder, 'log');
    yield* emptied(folder, log);
    const before = yield* copyListed(chosen);
    if (before !== undefined) yield* deleteEverythingIn(project, before);
    yield* (yield* Copies).bring({ worktree: path, commit, folder: copy });
    if (command !== null) {
      const code = yield* (yield* Processes).command({
        command,
        folder: copy,
        env: {},
        log,
      });
      if (code !== 0)
        return yield* new InstanceRefused({
          message: `${command} failed, with code ${code}. ${log} says why.`,
        });
    }
    const worktree = yield* copyListed(chosen);
    return worktree === undefined
      ? yield* new InstanceRefused({ message: `${copy} is no worktree.` })
      : worktree;
  });

export const prepare = (self: Self) =>
  Effect.gen(function* () {
    const { state } = yield* self.get;
    if (state._tag !== 'Preparing') return;
    yield* madeReady(state.chosen).pipe(
      Effect.flatMap((copy) => self.send({ _tag: 'Prepared', copy })),
      Effect.catchCause((cause) =>
        Effect.gen(function* () {
          const error = Cause.squash(cause);
          yield* self.send({
            _tag: 'Ended',
            problem:
              error instanceof Error ? error.message : Cause.pretty(cause),
            now: yield* Clock.currentTimeMillis,
          });
        }),
      ),
    );
  });
