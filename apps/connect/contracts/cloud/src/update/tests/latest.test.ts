import { readFileSync } from 'node:fs';
import { Schema } from 'effect';
import { expect, it } from 'vitest';
import { describeWireType } from '@kestack/std-toolkit/eschema';
import { CLI_LATEST_PATH, CliLatest } from '../latest.js';

const FROZEN = JSON.parse(
  readFileSync(new URL('../cli-latest.snapshot.json', import.meta.url), 'utf8'),
);

it('never changes the call every Launcher makes, so -u cannot rewrite it', () => {
  expect(CLI_LATEST_PATH).toBe('/rpc/cli/latest');
  expect(JSON.parse(JSON.stringify(describeWireType(CliLatest.ast)))).toEqual(
    FROZEN,
  );
});

it('reads an answer as the first launcher read it', () => {
  const answer = {
    version: '0.0.7',
    generations: { heartbeat: 1, agents: 1, chats: 2 },
    url: 'https://connect.kishore.app/releases/ke-connect-0123456789ab.tgz',
    sha256: 'ab'.repeat(32),
  };
  expect(Schema.decodeUnknownSync(CliLatest)(answer)).toEqual(answer);
});
