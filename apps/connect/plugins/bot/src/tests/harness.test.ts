import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Effect, Layer, Stream } from 'effect';
import { afterAll, describe, expect, it } from 'vitest';
import { layer as door } from '../server/services/door/real/index.ts';
import { Harness } from '../server/services/harness/contract/index.ts';
import { claudeAt, claudeIn } from '../server/services/harness/real/index.ts';

const folder = mkdtempSync(join(tmpdir(), 'bot-harness-'));

afterAll(() => rmSync(folder, { recursive: true, force: true }));

const recorder = (name: string) => {
  const argv = join(folder, `${name}.json`);
  const script = join(folder, name);
  writeFileSync(
    script,
    `#!/usr/bin/env node\nrequire('node:fs').writeFileSync(${JSON.stringify(argv)}, JSON.stringify(process.argv.slice(2)));\nprocess.exit(1);\n`,
  );
  chmodSync(script, 0o755);
  return { script, argv };
};

const gate = {
  tools: Effect.succeed([]),
  call: () => Effect.succeed({ content: [] }),
};

const started = (script: string, web: { search: boolean; fetch: boolean }) =>
  Effect.gen(function* () {
    const harness = yield* Harness;
    yield* harness
      .run({
        native: null,
        prompt: 'Hello',
        system: 'Be brief.',
        model: 'haiku',
        web,
        gate,
      })
      .pipe(Stream.runDrain, Effect.ignore);
  }).pipe(
    Effect.provide(claudeAt(script).pipe(Layer.provide(door))),
    Effect.scoped,
  );

const flag = (argv: ReadonlyArray<string>, name: string) => {
  const joined = argv.find((each) => each.startsWith(`${name}=`));
  if (joined !== undefined) return joined.slice(name.length + 1);
  const at = argv.indexOf(name);
  return at === -1 ? undefined : argv[at + 1];
};

describe('the real Claude harness', () => {
  it('starts Claude with no shell or file tools, only the apps server, and no settings from disk', async () => {
    const { script, argv } = recorder('claude');
    await Effect.runPromise(started(script, { search: false, fetch: false }));
    expect(existsSync(argv)).toBe(true);
    const given: ReadonlyArray<string> = JSON.parse(readFileSync(argv, 'utf8'));
    expect(flag(given, '--tools')).toBe('');
    expect(given).toContain('--strict-mcp-config');
    expect(flag(given, '--setting-sources')).toBe('');
    expect(flag(given, '--permission-prompt-tool')).toBe('stdio');
    const mcp = JSON.parse(flag(given, '--mcp-config') ?? '{}') as {
      mcpServers: Record<string, { type: string; url: string }>;
    };
    expect(Object.keys(mcp.mcpServers)).toEqual([Harness.SERVER]);
    expect(mcp.mcpServers[Harness.SERVER]!.url).toMatch(
      /^http:\/\/127\.0\.0\.1:\d+\/mcp$/,
    );
  });

  it('gives Claude only the web tools the bot allows', async () => {
    const { script, argv } = recorder('claude-web');
    await Effect.runPromise(started(script, { search: true, fetch: false }));
    const given: ReadonlyArray<string> = JSON.parse(readFileSync(argv, 'utf8'));
    expect(flag(given, '--tools')).toBe(Harness.WEB_SEARCH);
  });

  it('finds claude where installers put it, even on a thin PATH', () => {
    const home = mkdtempSync(join(folder, 'home-'));
    const local = join(home, '.local', 'bin');
    mkdirSync(local, { recursive: true });
    writeFileSync(join(local, 'claude'), '#!/bin/sh\n');
    chmodSync(join(local, 'claude'), 0o755);
    expect(claudeIn({ PATH: '/usr/bin:/bin', HOME: home })).toBe(
      join(local, 'claude'),
    );
  });
});
