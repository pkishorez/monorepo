import { describe, expect, it } from 'vitest';
import { passedEnv } from '../real/env.js';
import { envOf } from '../real/process/runner.js';

const computerEnv = {
  PATH: '/usr/bin:/opt/homebrew/bin',
  HOME: '/Users/ada',
  TMPDIR: '/tmp/ada',
  LANG: 'en_GB.UTF-8',
  LC_ALL: 'en_GB.UTF-8',
  XDG_CACHE_HOME: '/Users/ada/.cache',
  https_proxy: 'http://proxy:8080',
  OPENROUTER_API_KEY: 'sk-or-secret',
  ANTHROPIC_API_KEY: 'sk-ant-secret',
  AWS_SECRET_ACCESS_KEY: 'aws-secret',
  CONNECT_TOKEN: 'old-token',
  CONNECT_KEY_GEMINI: 'not-declared',
  NODE_OPTIONS: '--conditions=@kestack/source',
  LINEAR_CLIENT_SECRET: 'linear-secret',
};

describe('what a Plugin’s process is given of the Computer’s environment', () => {
  it('passes only what programs need to run, never a secret', () => {
    expect(passedEnv(computerEnv)).toEqual({
      PATH: '/usr/bin:/opt/homebrew/bin',
      HOME: '/Users/ada',
      TMPDIR: '/tmp/ada',
      LANG: 'en_GB.UTF-8',
      LC_ALL: 'en_GB.UTF-8',
      XDG_CACHE_HOME: '/Users/ada/.cache',
      https_proxy: 'http://proxy:8080',
      NODE_OPTIONS: '--conditions=@kestack/source',
    });
  });

  it('adds what Connect sets and only the Keys the Plugin declares', () => {
    const before = { ...process.env };
    Object.assign(process.env, computerEnv);
    try {
      const env = envOf(
        {
          id: 'c1/todos',
          file: '/plugins/todos/package/server.mjs',
          data: '/plugins/todos/data',
          computer: 'c1',
          port: 4100,
          hostPort: 4343,
          token: 'token',
          credential: 'credential',
          log: '/plugins/todos/plugin.log',
          env: { CONNECT_KEY_OPENROUTER: 'declared' },
        },
        'https://connect.example',
      );
      expect(env).toMatchObject({
        PATH: '/usr/bin:/opt/homebrew/bin',
        HOME: '/Users/ada',
        PLUGIN_DATA: '/plugins/todos/data',
        CONNECT_TOKEN: 'token',
        CONNECT_CREDENTIAL: 'credential',
        CONNECT_KEY_OPENROUTER: 'declared',
      });
      for (const name of [
        'OPENROUTER_API_KEY',
        'ANTHROPIC_API_KEY',
        'AWS_SECRET_ACCESS_KEY',
        'CONNECT_KEY_GEMINI',
        'LINEAR_CLIENT_SECRET',
      ])
        expect(env).not.toHaveProperty(name);
    } finally {
      for (const name of Object.keys(process.env))
        if (!(name in before)) delete process.env[name];
      Object.assign(process.env, before);
    }
  });
});
