import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, realpathSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Effect, Layer, Stream } from 'effect';
import { describe, expect, it } from 'vitest';
import { projectsLayer } from '../../../services/projects/real/index.js';
import { worktreesLayer } from '../../../services/worktrees/real/index.js';
import { WorkbenchTools } from '../contract/index.js';
import { handlers } from '../real/index.js';

const call = (
  dataFolder: string,
  name: 'workbench_projects' | 'workbench_add_project',
  params: Record<string, string> = {},
) =>
  Effect.runPromise(
    Effect.gen(function* () {
      const toolkit = yield* WorkbenchTools;
      const results = yield* toolkit.handle(name, params);
      const [last] = yield* Stream.runCollect(results).pipe(
        Effect.map((all) => all.toReversed()),
      );
      return last?.result;
    }).pipe(
      Effect.provide(
        handlers.pipe(
          Layer.provide(projectsLayer({ dataFolder })),
          Layer.provide(worktreesLayer),
        ),
      ),
    ),
  );

describe('workbench tools', () => {
  it('list nothing until a project is added, then its worktrees', async () => {
    const root = realpathSync(mkdtempSync(join(tmpdir(), 'tools-')));
    const main = join(root, 'shop');
    mkdirSync(main);
    execFileSync('git', ['init', '-q', '-b', 'main', main]);
    writeFileSync(join(main, 'workbench.ts'), '');
    const data = join(root, 'data');

    expect(await call(data, 'workbench_projects')).toMatch(/no project added/);
    await call(data, 'workbench_add_project', { folder: main });
    expect(await call(data, 'workbench_projects')).toBe(
      [`shop  ${main}`, `  main  ${main}`].join('\n'),
    );
  });
});
