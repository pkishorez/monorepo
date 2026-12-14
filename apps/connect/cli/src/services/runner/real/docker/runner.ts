import { execFile, spawn } from 'node:child_process';
import { basename, dirname } from 'node:path';
import { Duration, Effect } from 'effect';
import {
  CHECKS_FLAG,
  PluginEnv,
} from '@kestack/connect-plugin-contract/server';
import type {
  Availability,
  PluginRunner,
  RunnerStart,
} from '../../contract/index.js';
import { answeredChecks } from '../checks.js';
import { GRACE, stopChild, waitExit, watched } from '../child.js';

export const IMAGE = 'node:24-alpine';

const INSIDE_PORT = 8080;
const PACKAGE = '/plugin';
const DATA = '/data';
const HOST_NAME = 'host.docker.internal';
const ASK = Duration.seconds(15);
const PULL = Duration.minutes(5);
const CLI_GONE = Duration.seconds(5);

const UNAVAILABLE: Availability = {
  _tag: 'Unavailable',
  why: 'Docker is not available',
};

const docker = (args: ReadonlyArray<string>, within: Duration.Input = ASK) =>
  Effect.callback<{ readonly ok: boolean; readonly output: string }>(
    (resume) => {
      execFile(
        'docker',
        [...args],
        { timeout: Duration.toMillis(Duration.fromInputUnsafe(within)) },
        (error, stdout, stderr) =>
          resume(
            Effect.succeed({
              ok: error === null,
              output: `${stdout}${stderr}`.trim(),
            }),
          ),
      );
    },
  );

export const containerOf = (id: string) =>
  `ke-connect_${id.split('/').join('_')}`;

const available = Effect.gen(function* () {
  if (!(yield* docker(['info', '--format', '{{.ServerVersion}}'])).ok)
    return UNAVAILABLE;
  if ((yield* docker(['image', 'inspect', IMAGE])).ok)
    return { _tag: 'Available' } as const;
  yield* Effect.log(`Pulling ${IMAGE} for the Docker Runner`);
  const pulled = yield* docker(['pull', IMAGE], PULL);
  return pulled.ok
    ? ({ _tag: 'Available' } as const)
    : ({
        _tag: 'Unavailable',
        why: `Docker could not pull ${IMAGE}: ${pulled.output.split('\n').at(-1)}`,
      } as const);
});

const userOf = () => {
  const uid = process.getuid?.();
  const gid = process.getgid?.();
  return uid === undefined || gid === undefined
    ? []
    : ['--user', `${uid}:${gid}`];
};

const closedOff = () => [
  'run',
  '--rm',
  '--init',
  ...userOf(),
  '--cap-drop',
  'ALL',
  '--security-opt',
  'no-new-privileges',
  '--read-only',
  '--tmpfs',
  '/tmp',
];

export const argsOf = (
  start: RunnerStart,
  platform: NodeJS.Platform = process.platform,
) => [
  ...closedOff(),
  '--name',
  containerOf(start.id),
  ...(platform === 'linux' ? [`--add-host=${HOST_NAME}:host-gateway`] : []),
  '--publish',
  `127.0.0.1:${start.port}:${INSIDE_PORT}`,
  '--volume',
  `${dirname(start.file)}:${PACKAGE}:ro`,
  '--volume',
  `${start.data}:${DATA}`,
  ...[...Object.values(PluginEnv), ...Object.keys(start.env)].flatMap(
    (name) => ['--env', name],
  ),
  IMAGE,
  'node',
  `${PACKAGE}/${basename(start.file)}`,
];

const checksArgs = (file: string) => [
  ...closedOff(),
  '--volume',
  `${dirname(file)}:${PACKAGE}:ro`,
  IMAGE,
  'node',
  `${PACKAGE}/${basename(file)}`,
  CHECKS_FLAG,
];

const envOf = (start: RunnerStart, cloud: string) => ({
  ...process.env,
  [PluginEnv.listen]: `0.0.0.0:${INSIDE_PORT}`,
  [PluginEnv.data]: DATA,
  [PluginEnv.computer]: start.computer,
  [PluginEnv.connectUrl]: `http://${HOST_NAME}:${start.hostPort}`,
  [PluginEnv.connectToken]: start.token,
  [PluginEnv.credential]: start.credential,
  [PluginEnv.cloud]: cloud,
  ...start.env,
});

export const dockerRunner = (cloud: string): PluginRunner => ({
  available,
  checks: (file) => answeredChecks('docker', checksArgs(file)),
  start: (start) =>
    Effect.acquireRelease(
      Effect.gen(function* () {
        const name = containerOf(start.id);
        yield* docker(['rm', '--force', name]);
        const child = spawn('docker', argsOf(start), {
          stdio: ['ignore', 'pipe', 'pipe'],
          env: envOf(start, cloud),
        });
        const stop = Effect.gen(function* () {
          yield* docker(
            ['stop', '--time', String(Duration.toSeconds(GRACE)), name],
            Duration.sum(GRACE, ASK),
          );
          if (!(yield* waitExit(child, CLI_GONE))) yield* stopChild(child);
          yield* docker(['rm', '--force', name]);
        });
        return yield* watched(child, start.log, stop);
      }),
      (running) => running.stop,
    ),
});
