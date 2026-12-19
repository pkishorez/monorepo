import { join } from 'node:path';
import { Effect } from 'effect';
import { run } from '../../../shared/index.ts';
import { exists, must, remove, write } from './file.ts';
import type { Keeper, Service } from './service.ts';

const plain = (text: string) => text.replaceAll('%', '%%');

const quoted = (text: string) =>
  `"${plain(text)
    .replaceAll('\\', '\\\\')
    .replaceAll('"', '\\"')
    .replaceAll('\n', '\\n')}"`;

const argument = (text: string) => quoted(text).replaceAll('$', '$$$$');

export const unitOf = ({ label, command, env, folder, log }: Service) =>
  [
    '[Unit]',
    `Description=${label}`,
    'StartLimitIntervalSec=0',
    '',
    '[Service]',
    `ExecStart=${command.map(argument).join(' ')}`,
    `WorkingDirectory=${plain(folder)}`,
    ...Object.entries(env).map(
      ([name, value]) => `Environment=${quoted(`${name}=${value}`)}`,
    ),
    'Restart=on-failure',
    'RestartSec=5',
    `StandardOutput=append:${plain(log)}`,
    `StandardError=append:${plain(log)}`,
    '',
    '[Install]',
    'WantedBy=default.target',
    '',
  ].join('\n');

const systemctl = (doing: string, ...args: ReadonlyArray<string>) =>
  must(doing, 'systemctl', ['--user', ...args]);

const runWithNobodyLoggedIn = (user: string) =>
  Effect.flatMap(run('loginctl', ['enable-linger', user]), ({ ok, why }) =>
    ok
      ? Effect.void
      : Effect.logWarning(
          `It stops when you log out, until you run "sudo loginctl enable-linger ${user}": ${why}`,
        ),
  );

export const linux = ({
  config,
  user,
}: {
  readonly config: string;
  readonly user: string;
}): Keeper => {
  const fileOf = (label: string) =>
    join(config, 'systemd', 'user', `${label}.service`);

  return {
    turnOn: (service) =>
      Effect.gen(function* () {
        const { label } = service;
        yield* write(fileOf(label), unitOf(service));
        yield* systemctl('reach systemd', 'daemon-reload');
        yield* systemctl(`start ${label} at login`, 'enable', label);
        yield* systemctl(`start ${label}`, 'restart', label);
        yield* runWithNobodyLoggedIn(user);
      }),
    turnOff: (label) =>
      Effect.gen(function* () {
        const file = fileOf(label);
        if (!(yield* exists(file))) return;
        yield* systemctl(`stop ${label}`, 'disable', '--now', label);
        yield* remove(file);
        yield* systemctl('reach systemd', 'daemon-reload');
      }),
    status: (label) =>
      Effect.gen(function* () {
        if (!(yield* exists(fileOf(label)))) return 'off';
        const { ok } = yield* run('systemctl', [
          '--user',
          'is-active',
          '--quiet',
          label,
        ]);
        return ok ? 'running' : 'stopped';
      }),
  };
};
