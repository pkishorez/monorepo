import { Effect, Schema } from 'effect';
import { Command } from '@kestack/kabuki';
import { connectHost } from '@kestack/connect-protocol/forward';
import { isLocalPage } from '@kestack/connect-protocol/frame';
import { Host } from '../../services/host/contract/index.js';
import { pick } from '../../shared/index.js';
import { Transport } from '../../shared/index.js';

export const remember = Command.make('remember', {
  args: Schema.Struct({ computer: Schema.String }),
  run: ({ computer }) => Effect.ignore(pick(computer)),
});

export const reload = Command.make('reload', {
  args: Schema.Struct({ computers: Schema.Array(Schema.String) }),
  run: ({ computers }) =>
    Effect.gen(function* () {
      const transport = yield* Transport;
      const answers = yield* Effect.forEach(
        computers,
        (computer) =>
          transport.reload(computer).pipe(
            Effect.as([]),
            Effect.catch((why) => Effect.succeed([{ computer, why }])),
          ),
        { concurrency: 'unbounded' },
      );
      return { _tag: 'ReloadEnded' as const, refused: answers.flat() };
    }),
});

export const toConnect = Command.make('toConnect', {
  args: Schema.Struct({}),
  run: () =>
    Effect.gen(function* () {
      const at = globalThis.location;
      if (at === undefined || isLocalPage(at.href)) return;
      const page = yield* (yield* Host).page;
      if (page === null) return;
      (globalThis.top ?? globalThis).location.href =
        `https://${connectHost(page)}/`;
    }),
});
