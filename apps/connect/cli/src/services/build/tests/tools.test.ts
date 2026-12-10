import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Effect } from 'effect';
import { afterEach, describe, expect, it } from 'vitest';
import { runTool } from '../real/tools.js';

const made: Array<string> = [];

afterEach(() => {
  for (const folder of made.splice(0))
    rmSync(folder, { recursive: true, force: true });
});

const pluginWith = (script: string | null) => {
  const folder = mkdtempSync(join(tmpdir(), 'kc-tools-'));
  made.push(folder);
  writeFileSync(join(folder, 'package.json'), '{"name":"notes"}');
  if (script !== null) {
    const tool = join(folder, 'node_modules', 'checker');
    mkdirSync(tool, { recursive: true });
    writeFileSync(
      join(tool, 'package.json'),
      JSON.stringify({ name: 'checker', bin: { check: './check.js' } }),
    );
    writeFileSync(join(tool, 'check.js'), script);
  }
  return folder;
};

const TOOL = { package: 'checker', bin: 'check' };

describe("a Plugin's own tools", () => {
  it('runs the one the Plugin installed, in its folder', async () => {
    const folder = pluginWith(
      'if (process.argv[2] !== "run") process.exit(3);',
    );
    expect(await Effect.runPromise(runTool(folder, TOOL, ['run']))).toEqual({
      _tag: 'Passed',
    });
  });

  it('gives the last lines it printed when it fails', async () => {
    const folder = pluginWith(
      'console.log("one"); console.error("two failed"); process.exit(1);',
    );
    expect(await Effect.runPromise(runTool(folder, TOOL, []))).toEqual({
      _tag: 'Failed',
      output: 'one\ntwo failed',
    });
  });

  it('says so when the Plugin has not installed it', async () => {
    expect(
      await Effect.runPromise(runTool(pluginWith(null), TOOL, [])),
    ).toEqual({ _tag: 'Missing', tool: 'checker' });
  });
});
