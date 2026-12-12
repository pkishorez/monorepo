import { describe, expect, it } from 'vitest';
import { type ImportsRule, type Tree, listTree, presets } from '../index.ts';
import {
  type OpenDoors,
  importMessage,
  judgeImport as judgeThrough,
} from '../project/rules/imports/index.ts';

const judgeImport = (
  tree: Tree,
  rule: ImportsRule,
  importer: string,
  target: string,
  held: Partial<OpenDoors> = {},
) =>
  judgeThrough(
    tree,
    rule,
    { area: '', folders: rule.doors, named: [], ...held },
    importer,
    target,
  );

const tree = listTree([
  'package.json',
  'apps/web/package.json',
  'apps/web/src/start.ts',
  'apps/web/src/feature/index.ts',
  'apps/web/src/feature/part.ts',
  'apps/web/src/feature/logic/shared/index.ts',
  'apps/web/src/feature/logic/shared/shape.ts',
  'apps/web/src/feature/logic/shared/format/index.ts',
  'apps/web/src/feature/view/index.ts',
  'apps/web/src/feature/view/body.ts',
  'apps/web/src/feature/view/helper.ts',
  'apps/web/src/other/index.ts',
  'libs/util/package.json',
  'libs/util/index.ts',
]);

const kabuki = presets.kabuki.imports!;
const judge = (from: string, to: string) =>
  judgeImport(tree, kabuki, `apps/web/src/${from}`, `apps/web/src/${to}`);

const units = listTree([
  'package.json',
  'src/feature/server/index.ts',
  'src/feature/server/mcp/tools/contract/index.ts',
  'src/feature/server/mcp/tools/real/index.ts',
  'src/feature/server/mcp/tools/tests/tools.test.ts',
  'src/feature/server/other/contract/index.ts',
  'src/feature/server/other/real/index.ts',
  'src/feature/server/db/index.ts',
  'src/feature/server/db/table.ts',
  'src/feature/server/services/rows/real/index.ts',
  'src/feature/actor-feature/index.ts',
]);
const dbs = listTree([
  'package.json',
  'src/feature/server/services/db/index.ts',
  'src/feature/server/services/rows/real/index.ts',
]);
const judgeUnit = (from: string, to: string) =>
  judgeImport(units, kabuki, `src/feature/${from}`, `src/feature/${to}`);

describe('an MCP Toolkit contract, mcp/*/contract', () => {
  it('is open to its own real/ and tests/', () => {
    expect(
      judgeUnit(
        'server/mcp/tools/real/index.ts',
        'server/mcp/tools/contract/index.ts',
      ),
    ).toEqual({ ok: true, door: 'src/feature/server/mcp/tools/contract' });
    expect(
      judgeUnit(
        'server/mcp/tools/tests/tools.test.ts',
        'server/mcp/tools/contract/index.ts',
      ),
    ).toEqual({ ok: true });
  });

  it('is open to its server only, not to the feature outside it', () => {
    expect(
      judgeUnit('actor-feature/index.ts', 'server/mcp/tools/contract/index.ts'),
    ).toEqual({ ok: false, reason: 'door', doors: kabuki.doors });
  });

  it('opens no other folder named contract', () => {
    expect(
      judgeUnit('server/other/real/index.ts', 'server/other/contract/index.ts'),
    ).toEqual({ ok: false, reason: 'door', doors: kabuki.doors });
  });
});

describe("a server's database, server/db", () => {
  it('is open to the services of its server', () => {
    expect(
      judgeUnit('server/services/rows/real/index.ts', 'server/db/index.ts'),
    ).toEqual({ ok: true, door: 'src/feature/server/db' });
  });

  it('opens no other folder named db', () => {
    expect(
      judgeImport(
        dbs,
        kabuki,
        'src/feature/server/services/rows/real/index.ts',
        'src/feature/server/services/db/index.ts',
      ),
    ).toEqual({ ok: false, reason: 'door', doors: kabuki.doors });
  });

  it('keeps its inside private', () => {
    expect(
      judgeUnit('server/services/rows/real/index.ts', 'server/db/table.ts'),
    ).toEqual({ ok: false, reason: 'door', doors: kabuki.doors });
  });
});

describe("an Actor's Stories, stories/", () => {
  const actors = listTree([
    'package.json',
    'src/index.ts',
    'src/actor-x/index.ts',
    'src/actor-x/actor.tsx',
    'src/actor-x/stories/index.ts',
    'src/actor-x/stories/people.ts',
    'src/actor-x/tests/index.ts',
    'src/actor-x/children/actor-y/index.ts',
    'src/actor-x/children/actor-y/actor.tsx',
    'src/actor-x/children/actor-y/stories/index.ts',
    'src/actor-x/children/actor-y/stories/people.ts',
    'src/actor-x/children/actor-y/children/actor-z/index.ts',
    'src/actor-x/children/actor-y/children/actor-z/stories/index.ts',
    'src/actor-x/children/shared/actor-w/index.ts',
    'src/actor-x/children/shared/actor-w/stories/index.ts',
    'src/actor-q/index.ts',
    'src/actor-q/stories/index.ts',
  ]);
  const judgeStory = (from: string, to: string) =>
    judgeImport(actors, kabuki, `src/${from}`, `src/${to}`);
  const refused = { ok: false, reason: 'door', doors: kabuki.doors };

  it('may import the index file of the Actor that holds it', () => {
    expect(judgeStory('actor-x/stories/index.ts', 'actor-x/index.ts')).toEqual({
      ok: true,
      tree: true,
    });
    expect(
      judgeStory(
        'actor-x/children/actor-y/stories/index.ts',
        'actor-x/children/actor-y/index.ts',
      ),
    ).toEqual({ ok: true, tree: true });
  });

  it('may import the Stories of any Actor below its own, at any depth', () => {
    for (const below of [
      'actor-x/children/actor-y/stories/index.ts',
      'actor-x/children/actor-y/children/actor-z/stories/index.ts',
      'actor-x/children/shared/actor-w/stories/index.ts',
    ])
      expect(judgeStory('actor-x/stories/index.ts', below)).toEqual({
        ok: true,
        tree: true,
      });
  });

  it("may not import the Actor's other files", () => {
    expect(judgeStory('actor-x/stories/index.ts', 'actor-x/actor.tsx')).toEqual(
      refused,
    );
  });

  it("may not import a Child's other files", () => {
    for (const child of [
      'actor-x/children/actor-y/index.ts',
      'actor-x/children/actor-y/actor.tsx',
      'actor-x/children/actor-y/stories/people.ts',
    ])
      expect(judgeStory('actor-x/stories/index.ts', child)).toEqual(refused);
  });

  it('may not import an index file further up', () => {
    expect(judgeStory('actor-x/stories/index.ts', 'index.ts')).toEqual(refused);
    expect(
      judgeStory(
        'actor-x/children/actor-y/stories/index.ts',
        'actor-x/index.ts',
      ),
    ).toEqual(refused);
  });

  it('may not import the Stories of its parent or of an Actor beside its own', () => {
    expect(
      judgeStory(
        'actor-x/children/actor-y/stories/index.ts',
        'actor-x/stories/index.ts',
      ),
    ).toEqual(refused);
    expect(
      judgeStory('actor-x/stories/index.ts', 'actor-q/stories/index.ts'),
    ).toEqual(refused);
  });

  it('opens nothing to a folder with another name', () => {
    expect(judgeStory('actor-x/tests/index.ts', 'actor-x/index.ts')).toEqual(
      refused,
    );
    expect(
      judgeStory(
        'actor-x/tests/index.ts',
        'actor-x/children/actor-y/stories/index.ts',
      ),
    ).toEqual(refused);
  });

  it('opens nothing without trees, as the default preset has none', () => {
    expect(
      judgeImport(
        actors,
        presets.default.imports!,
        'src/actor-x/stories/index.ts',
        'src/actor-x/index.ts',
      ),
    ).toEqual({ ok: false, reason: 'door', doors: ['shared', 'contract'] });
  });
});

describe('judgeImport', () => {
  it('lets a file import any file in its own module', () => {
    expect(judge('feature/index.ts', 'feature/part.ts')).toEqual({ ok: true });
  });

  it('lets a file import the index file of a module below it', () => {
    expect(judge('start.ts', 'feature/index.ts')).toEqual({ ok: true });
    expect(judge('feature/index.ts', 'feature/view/index.ts')).toEqual({
      ok: true,
    });
  });

  it('refuses a file inside a module below, naming the module', () => {
    expect(judge('feature/index.ts', 'feature/logic/shared/shape.ts')).toEqual({
      ok: false,
      reason: 'inside',
      module: 'apps/web/src/feature/logic/shared',
    });
  });

  it('lets a file import a door above it, naming the door', () => {
    expect(
      judge('feature/view/body.ts', 'feature/logic/shared/index.ts'),
    ).toEqual({ ok: true, door: 'apps/web/src/feature/logic/shared' });
  });

  it('names the door a folder directly inside it is opened by', () => {
    expect(
      judge('feature/view/body.ts', 'feature/logic/shared/format/index.ts'),
    ).toEqual({ ok: true, door: 'apps/web/src/feature/logic/shared' });
  });

  it('refuses a module beside it that is not a door', () => {
    expect(judge('feature/index.ts', 'other/index.ts')).toEqual({
      ok: false,
      reason: 'door',
      doors: kabuki.doors,
    });
  });

  it('never judges a file in another package', () => {
    expect(
      judgeImport(tree, kabuki, 'apps/web/src/start.ts', 'libs/util/index.ts'),
    ).toEqual({ ok: true });
  });
});

describe('what judgeImport never judges', () => {
  const nested = listTree([
    'pkg/package.json',
    'pkg/src/a/index.ts',
    'pkg/src/a/f.ts',
    'pkg/src/inner/package.json',
    'pkg/src/inner/src/deep.ts',
  ]);
  const shared = { doors: ['shared'] };

  it('lets a file import a package nested inside its own', () => {
    expect(
      judgeImport(
        nested,
        shared,
        'pkg/src/a/f.ts',
        'pkg/src/inner/src/deep.ts',
      ),
    ).toEqual({ ok: true });
  });

  it('never takes a door owned by a folder above the package', () => {
    const outside = listTree([
      'shared/package.json',
      'shared/x/index.ts',
      'shared/y/index.ts',
      'shared/y/f.ts',
    ]);
    expect(
      judgeImport(outside, shared, 'shared/y/f.ts', 'shared/x/index.ts'),
    ).toEqual({ ok: false, reason: 'door', doors: ['shared'] });
    const named = listTree([
      'packages/shared/package.json',
      'packages/shared/x/index.ts',
      'packages/shared/y/index.ts',
      'packages/shared/y/f.ts',
    ]);
    expect(
      judgeImport(
        named,
        shared,
        'packages/shared/y/f.ts',
        'packages/shared/x/index.ts',
      ),
    ).toEqual({ ok: false, reason: 'door', doors: ['shared'] });
  });
});

describe('importMessage', () => {
  it('names the module to import from the package', () => {
    expect(
      importMessage(
        { ok: false, reason: 'inside', module: 'apps/web/src/feature' },
        './feature/part.ts',
        'apps/web',
      ),
    ).toBe(
      "'./feature/part.ts' reaches inside src/feature. Import src/feature through its index file, and export what you need from there.",
    );
  });

  it('names the doors to use instead', () => {
    expect(
      importMessage(
        { ok: false, reason: 'door', doors: ['shared'] },
        'src/other/index.ts',
        'apps/web',
      ),
    ).toBe(
      "'src/other/index.ts' is beside or above this file and is not a door. Import a door's index file (shared), or move what you need into one.",
    );
  });
});

describe('a door named in "doors"', () => {
  const plugin = listTree([
    'package.json',
    'src/plugin.ts',
    'src/actions.ts',
    'src/server.ts',
    'src/ui/index.tsx',
    'src/ui/actor-x/index.ts',
    'src/ui/actor-x/view/view.tsx',
    'src/core/index.ts',
    'src/core/actor/index.ts',
    'src/core/actor/part.ts',
    'src/core/actor/deep/index.ts',
    'src/core/engine/index.ts',
  ]);
  const judgeNamed = (from: string, to: string) =>
    judgeImport(plugin, kabuki, from, to, {
      named: ['src/plugin.ts', 'src/core/actor'],
    });
  const refused = { ok: false, reason: 'door', doors: kabuki.doors };

  it('opens a file to every file below its folder, and no other file', () => {
    const view = 'src/ui/actor-x/view/view.tsx';
    expect(judgeNamed(view, 'src/plugin.ts')).toEqual({
      ok: true,
      door: 'src/plugin.ts',
      named: true,
    });
    expect(judgeNamed(view, 'src/actions.ts')).toEqual(refused);
  });

  it("opens a module's index file, and nothing else in it", () => {
    const engine = 'src/core/engine/index.ts';
    expect(judgeNamed(engine, 'src/core/actor/index.ts')).toEqual({
      ok: true,
      door: 'src/core/actor',
      named: true,
    });
    for (const inner of ['part.ts', 'deep/index.ts'])
      expect(judgeNamed(engine, `src/core/actor/${inner}`)).toEqual(refused);
  });

  it('stays shut to files outside the folder that holds it', () => {
    expect(judgeNamed('src/ui/index.tsx', 'src/core/actor/index.ts')).toEqual(
      refused,
    );
  });

  it('is not needed where a door folder already opens the module', () => {
    expect(
      judgeImport(
        plugin,
        { doors: ['actor'] },
        'src/core/engine/index.ts',
        'src/core/actor/index.ts',
        { named: ['src/core/actor'] },
      ),
    ).toEqual({ ok: true, door: 'src/core/actor' });
  });
});
