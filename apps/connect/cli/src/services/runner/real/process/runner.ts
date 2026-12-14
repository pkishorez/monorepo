import { spawn } from 'node:child_process';
import { Effect } from 'effect';
import {
  CHECKS_FLAG,
  PluginEnv,
} from '@kestack/connect-plugin-contract/server';
import type { PluginRunner, RunnerStart } from '../../contract/index.js';
import { answeredChecks } from '../checks.js';
import { stopChild, watched } from '../child.js';
import { passedEnv } from '../env.js';

const HOST = '127.0.0.1';

export const envOf = (start: RunnerStart, cloud: string) => ({
  ...passedEnv(process.env),
  [PluginEnv.listen]: `${HOST}:${start.port}`,
  [PluginEnv.data]: start.data,
  [PluginEnv.computer]: start.computer,
  [PluginEnv.connectUrl]: `http://${HOST}:${start.hostPort}`,
  [PluginEnv.connectToken]: start.token,
  [PluginEnv.credential]: start.credential,
  [PluginEnv.cloud]: cloud,
  ...start.env,
});

export const processRunner = (cloud: string): PluginRunner => ({
  available: Effect.succeed({ _tag: 'Available' }),
  checks: (file) => answeredChecks(process.execPath, [file, CHECKS_FLAG]),
  start: (start) =>
    Effect.acquireRelease(
      Effect.suspend(() => {
        const child = spawn(process.execPath, [start.file], {
          stdio: ['ignore', 'pipe', 'pipe'],
          env: envOf(start, cloud),
        });
        return watched(child, start.log, stopChild(child));
      }),
      (running) => running.stop,
    ),
});
