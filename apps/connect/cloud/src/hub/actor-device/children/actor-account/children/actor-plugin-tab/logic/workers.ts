import { Effect, Option, Queue, Schema, Stream } from 'effect';
import {
  type PhoneAnswered,
  PhoneAsked,
  type PhoneTold,
} from '@kestack/connect-protocol/forward';
import type { WorkersOf } from '@kestack/kabuki/types';
import { Pages } from '../../../../../../services/pages/contract/index.ts';
import { Phone } from '../../../../../../services/phone/contract/index.ts';
import { frameKey, type PluginTabShape, urlOf } from './shared/index.ts';

export const findingWorkers: WorkersOf<typeof PluginTabShape, 'Finding'> = {
  find: {
    run: (self) =>
      Effect.gen(function* () {
        const { model } = yield* self.get;
        const url = yield* Effect.flatMap(Pages, (pages) =>
          pages.url(model.plugin),
        );
        yield* self.send({ _tag: 'Found', url });
      }),
  },
};

const frameOf = (at: {
  readonly plugin: string;
  readonly account: string;
}): HTMLIFrameElement | null =>
  document.querySelector<HTMLIFrameElement>(
    `iframe[data-app="${CSS.escape(frameKey(at))}"]`,
  );

const WAITING_MAX = 256;

const asked = Schema.decodeUnknownOption(PhoneAsked);

const framed = typeof document !== 'undefined';

const messages = Stream.callback<MessageEvent>(
  (queue) =>
    Effect.acquireRelease(
      Effect.sync(() => {
        const heard = (event: MessageEvent) => {
          Queue.offerUnsafe(queue, event);
        };
        addEventListener('message', heard);
        return heard;
      }),
      (heard) => Effect.sync(() => removeEventListener('message', heard)),
    ),
  { bufferSize: WAITING_MAX, strategy: 'sliding' },
);

export const workers: WorkersOf<typeof PluginTabShape> = {
  line: {
    run: (self) =>
      Effect.gen(function* () {
        if (!framed) return;
        const phone = yield* Phone;
        const { model } = yield* self.get;
        const at = { plugin: model.plugin, account: model.account };
        const target = Effect.map(self.get, (now) => {
          const url = urlOf(now);
          const frame = frameOf(at);
          return url === null || frame?.contentWindow == null
            ? null
            : { window: frame.contentWindow, origin: new URL(url).origin };
        });
        const tell = (news: PhoneTold['news']) =>
          Effect.flatMap(target, (to) =>
            Effect.sync(() => {
              const message: PhoneTold = { _tag: 'PhoneTold', news };
              to?.window.postMessage(message, to.origin);
            }),
          );
        const hear = (event: MessageEvent) =>
          Effect.gen(function* () {
            const to = yield* target;
            if (
              to === null ||
              event.source !== to.window ||
              event.origin !== to.origin
            )
              return;
            const ask = asked(event.data);
            if (Option.isNone(ask)) return;
            const answer = yield* phone.answer(at, ask.value.ask);
            const message: PhoneAnswered = {
              _tag: 'PhoneAnswered',
              id: ask.value.id,
              answer,
            };
            to.window.postMessage(message, {
              targetOrigin: to.origin,
              transfer: answer._tag === 'Piece' ? [answer.bytes.buffer] : [],
            });
          });
        yield* Effect.forkScoped(Stream.runForEach(phone.news(at), tell));
        yield* messages.pipe(
          Stream.mapEffect(hear, { concurrency: 4 }),
          Stream.runDrain,
        );
      }),
  },
};
