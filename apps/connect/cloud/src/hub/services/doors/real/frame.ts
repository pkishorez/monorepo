import { Effect, Option, Schema } from 'effect';
import { pageOrigin } from '@kestack/connect-protocol/forward';
import {
  KEEP_HASH,
  KeepAnswer,
  TIDY_PATH,
  type Tidy,
  TidyAnswer,
} from '@kestack/connect-protocol/frame';

const TIDY_WITHIN = '20 seconds';

const KEEP_WITHIN = '2 minutes';

const tidyAnswerOf = Schema.decodeUnknownOption(TidyAnswer);

const keepAnswerOf = Schema.decodeUnknownOption(KeepAnswer);

type Say = (said: unknown) => void;

type Ended = Effect.Effect<void, string>;

const asking = (
  src: string,
  heard: (data: unknown, say: Say) => Ended | null,
): Ended =>
  Effect.callback<void, string>((resume) => {
    const { origin } = new URL(src);
    const frame = document.createElement('iframe');
    frame.hidden = true;
    frame.src = src;
    const listen = (event: MessageEvent) => {
      if (event.origin !== origin || event.source !== frame.contentWindow)
        return;
      const ended = heard(event.data, (said) =>
        frame.contentWindow?.postMessage(said, origin),
      );
      if (ended !== null) resume(ended);
    };
    addEventListener('message', listen);
    document.body.appendChild(frame);
    return Effect.sync(() => {
      removeEventListener('message', listen);
      frame.remove();
    });
  });

const atDoor = (
  plugin: string,
  duration: typeof TIDY_WITHIN | typeof KEEP_WITHIN,
  ask: (origin: string) => Ended,
): Ended =>
  Effect.suspend(() => {
    const origin = pageOrigin(location.origin, plugin);
    return origin === null
      ? Effect.fail(`No door for ${plugin} beside ${location.origin}.`)
      : ask(origin);
  }).pipe(
    Effect.timeoutOrElse({
      duration,
      orElse: () => Effect.fail(`The ${plugin} door did not answer in time.`),
    }),
  );

export const deliver = (plugin: string, plan: Tidy) =>
  atDoor(plugin, TIDY_WITHIN, (origin) =>
    asking(`${origin}${TIDY_PATH}`, (data, say) => {
      const answer = Option.getOrNull(tidyAnswerOf(data));
      switch (answer?._tag) {
        case 'TidyReady':
          say(plan);
          return null;
        case 'Tidied':
          return Effect.void;
        case 'TidyFailed':
          return Effect.fail(answer.why);
        default:
          return null;
      }
    }),
  );

export const keep = (plugin: string) =>
  atDoor(plugin, KEEP_WITHIN, (origin) =>
    asking(`${origin}/${KEEP_HASH}`, (data) => {
      const answer = Option.getOrNull(keepAnswerOf(data));
      switch (answer?._tag) {
        case 'Kept':
          return Effect.void;
        case 'KeepFailed':
          return Effect.fail(answer.why);
        default:
          return null;
      }
    }),
  );
