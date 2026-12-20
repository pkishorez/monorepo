import {
  mkdirSync,
  mkdtempSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { NodeServices } from '@effect/platform-node';
import { Effect } from 'effect';
import { RpcTest } from 'effect/rpc';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { kabukiLive } from '../../../kabuki/index.js';
import { ProjectsRpc } from '../../contract/index.js';
import { projectsRpcLive } from '../index.js';

describe('Projects RPC', () => {
  let folder: string;

  beforeEach(() => {
    folder = realpathSync(mkdtempSync(join(tmpdir(), 'projects-rpc-')));
    vi.stubEnv('XDG_DATA_HOME', join(folder, 'data'));
    const made = (path: string, text: string) => {
      mkdirSync(dirname(join(folder, path)), { recursive: true });
      writeFileSync(join(folder, path), text);
    };
    made('repo/.git/HEAD', 'ref: refs/heads/main\n');
    made('repo/package.json', JSON.stringify({ name: 'kestack' }));
    made('repo/pnpm-workspace.yaml', "packages:\n  - 'apps/*'\n");
    made(
      'repo/apps/shop/package.json',
      JSON.stringify({ name: 'shop', scripts: { 'build:fake': 'vp build' } }),
    );
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    rmSync(folder, { recursive: true, force: true });
  });

  it('reads the disk, and adds a Project once, by its top folder', () =>
    Effect.gen(function* () {
      const client = yield* RpcTest.makeClient(ProjectsRpc);
      const list = yield* client.ListFolders({ path: folder });
      expect(list.folders.map(({ name }) => name)).toContain('repo');
      const repo = join(folder, 'repo');
      expect((yield* client.ListFolders({ path: repo })).repository).toEqual({
        name: 'kestack',
        worktrees: 1,
      });
      const project = yield* client.AddProject({ folder: repo });
      expect(project).toMatchObject({
        id: 'kestack',
        folder: repo,
        found: true,
      });
      expect(yield* client.AddProject({ folder: repo })).toEqual(project);
      expect(
        (yield* client.ListWorktrees({ folder: repo })).worktrees,
      ).toHaveLength(1);
      expect((yield* client.ListPackages({ folder: repo })).packages).toEqual([
        {
          name: 'shop',
          path: 'apps/shop',
          folder: join(repo, 'apps/shop'),
          fakeApp: true,
        },
      ]);
      const refused = yield* Effect.flip(
        client.AddProject({ folder: join(repo, 'apps') }),
      );
      expect(refused.message).toContain('not the top folder');
      expect(
        (yield* Effect.flip(client.ListFolders({ path: 'relative' }))).message,
      ).toContain('not a full path');
    }).pipe(
      Effect.provide(projectsRpcLive),
      Effect.provide(kabukiLive({ origin: 'http://devtools' })),
      Effect.provide(NodeServices.layer),
      Effect.scoped,
      Effect.runPromise,
    ));
});
