import { appendFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { rm } from 'node:fs/promises';
import { dirname } from 'node:path';
import { Cause, Effect, Option, Stream } from 'effect';
import type { SelfOf } from '@kestack/kabuki/types';
import { Addresses } from '../../../../../addresses/contract/index.js';
import { Chromium } from '../../../../../chromium/contract/index.js';
import type { BrowserShape } from './shape.js';

type Self = SelfOf<typeof BrowserShape>;

const LONGEST_WAIT = '30 seconds';

const openAndFollow = (self: Self) =>
  Effect.gen(function* () {
    const { chosen } = (yield* self.get).model;
    const { url, port, profile, scenario, log } = chosen;
    const chromium = yield* Chromium;
    const addresses = yield* Addresses;
    const isNeeded = !(yield* chromium.isDownloaded);
    if (isNeeded) yield* self.send({ _tag: 'DownloadNeeded' });
    const program = yield* chromium.download;
    if (isNeeded) yield* self.send({ _tag: 'Downloaded' });
    const answered = yield* Effect.timeoutOption(
      addresses.waitUntilOpen(port),
      LONGEST_WAIT,
    );
    if (Option.isNone(answered)) return `${url} doesn’t answer.`;
    if (scenario !== null)
      yield* Effect.promise(() =>
        rm(profile, { recursive: true, force: true }),
      );
    const page = yield* chromium.open({ program, profile, url });
    yield* Effect.sync(() => {
      mkdirSync(dirname(log), { recursive: true });
      writeFileSync(log, '');
    });
    yield* Effect.forkScoped(
      Stream.runForEach(page.lines, (line) =>
        Effect.sync(() => appendFileSync(log, `${line}\n`)),
      ),
    );
    yield* self.send({ _tag: 'Opened', page });
    yield* Effect.forkScoped(
      Stream.runForEach(page.addresses, (at) =>
        self.send({ _tag: 'Moved', url: at }),
      ),
    );
    yield* page.ended;
    return 'Chrome closed by itself.';
  }).pipe(
    Effect.scoped,
    Effect.catch(({ message }) => Effect.succeed(message)),
    Effect.catchDefect((defect) =>
      Effect.succeed(Cause.pretty(Cause.die(defect))),
    ),
  );

export const live = (self: Self) =>
  Effect.gen(function* () {
    const problem = yield* Effect.raceFirst(
      openAndFollow(self),
      Effect.as(
        self.until(({ state }) => state._tag === 'Closing'),
        '',
      ),
    );
    yield* self.send({ _tag: 'Ended', problem });
  });

export const settle = (self: Self) =>
  Effect.asVoid(
    self.until(({ state }) => state._tag === 'Open' || state._tag === 'Failed'),
  );
