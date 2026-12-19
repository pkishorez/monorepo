import { join } from 'node:path';
import { Duration, Effect, Schedule } from 'effect';
import { run } from '../../../shared/index.ts';
import { exists, failed, must, remove, write } from './file.ts';
import type { Keeper, Service } from './service.ts';

const POLL = Schedule.spaced(Duration.millis(100));
const TO_STOP = Duration.seconds(30);

const escaped = (text: string) =>
  text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');

const text = (value: string) => `<string>${escaped(value)}</string>`;

const pairs = (of: { readonly [key: string]: string }) =>
  Object.entries(of).flatMap(([key, value]) => [
    `<key>${escaped(key)}</key>`,
    text(value),
  ]);

export const plistOf = ({ label, command, env, folder, log }: Service) =>
  [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">',
    '<plist version="1.0">',
    '<dict>',
    ...pairs({
      Label: label,
      WorkingDirectory: folder,
      StandardOutPath: log,
      StandardErrorPath: log,
    }),
    '<key>ProgramArguments</key>',
    '<array>',
    ...command.map(text),
    '</array>',
    '<key>EnvironmentVariables</key>',
    '<dict>',
    ...pairs(env),
    '</dict>',
    '<key>RunAtLoad</key>',
    '<true/>',
    '<key>KeepAlive</key>',
    '<dict>',
    '<key>SuccessfulExit</key>',
    '<false/>',
    '</dict>',
    '</dict>',
    '</plist>',
    '',
  ].join('\n');

export const mac = ({
  home,
  uid,
}: {
  readonly home: string;
  readonly uid: number;
}): Keeper => {
  const domain = `gui/${uid}`;
  const fileOf = (label: string) =>
    join(home, 'Library', 'LaunchAgents', `${label}.plist`);
  const known = (label: string) =>
    run('launchctl', ['print', `${domain}/${label}`]);

  const unload = (label: string) =>
    Effect.gen(function* () {
      if (!(yield* known(label)).ok) return;
      yield* run('launchctl', ['bootout', `${domain}/${label}`]);
      yield* known(label).pipe(
        Effect.repeat({ while: ({ ok }) => ok, schedule: POLL }),
        Effect.timeoutOrElse({
          duration: TO_STOP,
          orElse: () =>
            Effect.fail(failed(`stop ${label}`)('it is still running')),
        }),
      );
    });

  return {
    turnOn: (service) =>
      Effect.gen(function* () {
        const { label } = service;
        const file = fileOf(label);
        yield* unload(label);
        yield* write(file, plistOf(service));
        yield* run('launchctl', ['enable', `${domain}/${label}`]);
        yield* must(`start ${label}`, 'launchctl', ['bootstrap', domain, file]);
      }),
    turnOff: (label) => Effect.andThen(unload(label), remove(fileOf(label))),
    status: (label) =>
      Effect.gen(function* () {
        const { ok, out } = yield* known(label);
        if (ok) return /^\tstate = running$/m.test(out) ? 'running' : 'stopped';
        return (yield* exists(fileOf(label))) ? 'stopped' : 'off';
      }),
  };
};
