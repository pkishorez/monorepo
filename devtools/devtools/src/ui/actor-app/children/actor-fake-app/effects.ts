import { Effect, Stream } from 'effect';
import type { SelfOf } from '@kestack/kabuki/types';
import { DevtoolsServer } from '../../../services/devtools-server/contract/index.js';
import { appOf, keptAppOf, statusOf } from './shared/index.js';
import type { FakeAppShape } from './shape.js';

export const open = (self: SelfOf<typeof FakeAppShape, 'Opening'>) =>
  Effect.gen(function* () {
    const held = yield* self.until((now) => statusOf(now) !== 'finding');
    const kept = keptAppOf(held);
    yield* self.send({
      _tag: 'Opened',
      folder:
        kept !== undefined && kept.where.found && appOf(held) === undefined
          ? kept.folder
          : null,
    });
  });

export const build = (self: SelfOf<typeof FakeAppShape, 'Rebuilding'>) =>
  Effect.gen(function* () {
    const server = yield* DevtoolsServer;
    const { state } = yield* self.get;
    yield* Stream.runForEach(
      server.startFakeApp(state.folder, { again: true }),
      (event) =>
        self.send(
          event._tag === 'Output'
            ? { _tag: 'Progressed', line: event.line }
            : { _tag: 'Rebuilt' },
        ),
    );
  }).pipe(
    Effect.catch(({ message }) => self.send({ _tag: 'Refused', message })),
    Effect.catchDefect((defect) =>
      self.send({
        _tag: 'Refused',
        message: `DevTools broke while building it.\n${String(defect)}`,
      }),
    ),
  );
