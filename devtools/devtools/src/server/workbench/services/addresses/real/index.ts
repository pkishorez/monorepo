import { execFile } from 'node:child_process';
import { existsSync } from 'node:fs';
import { connect, createServer } from 'node:net';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { stripVTControlCharacters } from 'node:util';
import { Effect, Layer, Schedule } from 'effect';
import { AddressRefused, Addresses } from '../contract/index.js';
import type { Address } from '../contract/index.js';

const portless = (args: ReadonlyArray<string>) =>
  Effect.callback<void, AddressRefused>((resume) => {
    execFile('portless', [...args], (error, out, err) => {
      if (error === null) return resume(Effect.void);
      const said = stripVTControlCharacters(err || out).trim();
      return resume(
        Effect.fail(
          new AddressRefused({
            message:
              error.code === 'ENOENT'
                ? 'portless gives apps their addresses, and it is not installed. Install it with: npm i -g portless'
                : said || error.message,
          }),
        ),
      );
    });
  });

const assertFree = (port: number) =>
  Effect.callback<void, AddressRefused>((resume) => {
    const probe = createServer();
    probe.once('error', () =>
      resume(
        Effect.fail(
          new AddressRefused({
            message: `Port ${port}, the one this app always gets, is taken by another program. See which with: lsof -i :${port}`,
          }),
        ),
      ),
    );
    probe.listen(port, '127.0.0.1', () =>
      probe.close(() => resume(Effect.void)),
    );
  });

const isOpen = (port: number) =>
  Effect.callback<boolean>((resume) => {
    const socket = connect(port, '127.0.0.1');
    socket.once('connect', () => {
      socket.destroy();
      resume(Effect.succeed(true));
    });
    socket.once('error', () => resume(Effect.succeed(false)));
    return Effect.sync(() => socket.destroy());
  });

const nameInPortless = (host: string) => host.slice(0, host.lastIndexOf('.'));

const alias = ({ host, port }: Address) =>
  portless(['alias', nameInPortless(host), `${port}`]);

const removeAlias = ({ host }: Address) =>
  Effect.ignore(portless(['alias', '--remove', nameInPortless(host)]));

const stateFolder = () =>
  process.env['PORTLESS_STATE_DIR'] ?? join(homedir(), '.portless');

export const addressesLayer = Layer.succeed(Addresses)({
  open: (address) =>
    Effect.andThen(
      assertFree(address.port),
      Effect.acquireRelease(alias(address), () => removeAlias(address)),
    ),
  waitUntilOpen: (port) =>
    Effect.asVoid(
      Effect.repeat(isOpen(port), {
        until: (open) => open,
        schedule: Schedule.spaced('200 millis'),
      }),
    ),
  certificate: Effect.sync(() => {
    const file = join(stateFolder(), 'ca.pem');
    return existsSync(file) ? file : null;
  }),
});
