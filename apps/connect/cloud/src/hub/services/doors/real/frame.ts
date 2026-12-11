import { Effect, Schema } from 'effect';
import { pageOrigin } from '@kestack/connect-protocol/forward';
import {
  TIDY_PATH,
  type Tidy,
  TidyAnswer,
} from '@kestack/connect-protocol/frame';

const ANSWER_WITHIN = '20 seconds';

const answerOf = Schema.decodeUnknownOption(TidyAnswer);

const handed = (origin: string, plan: Tidy) =>
  Effect.callback<void, string>((resume) => {
    const frame = document.createElement('iframe');
    frame.hidden = true;
    frame.src = `${origin}${TIDY_PATH}`;
    const heard = (event: MessageEvent) => {
      if (event.origin !== origin || event.source !== frame.contentWindow)
        return;
      const answer = answerOf(event.data);
      if (answer._tag === 'None') return;
      switch (answer.value._tag) {
        case 'TidyReady':
          frame.contentWindow?.postMessage(plan, origin);
          return;
        case 'Tidied':
          resume(Effect.void);
          return;
        case 'TidyFailed':
          resume(Effect.fail(answer.value.why));
      }
    };
    addEventListener('message', heard);
    document.body.appendChild(frame);
    return Effect.sync(() => {
      removeEventListener('message', heard);
      frame.remove();
    });
  });

export const deliver = (plugin: string, plan: Tidy) =>
  Effect.suspend(() => {
    const origin = pageOrigin(location.origin, plugin);
    return origin === null
      ? Effect.fail(`No door for ${plugin} beside ${location.origin}.`)
      : handed(origin, plan);
  }).pipe(
    Effect.timeoutOrElse({
      duration: ANSWER_WITHIN,
      orElse: () => Effect.fail(`The ${plugin} door did not answer in time.`),
    }),
  );
