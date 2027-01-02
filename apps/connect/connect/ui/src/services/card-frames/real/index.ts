import { Effect, Layer } from 'effect';
import {
  ASKED,
  CARDS_PROTOCOL,
  openCardLine,
  TOLD,
} from '@kestack/connect-contracts/cards';
import {
  REDUCE_MOTION_ATTRIBUTE,
  THEME_ATTRIBUTE,
  THEMES,
  schemeOf,
} from '@kestack/web-platform/ui/foundations';
import { CardFrames } from '../contract/index.ts';
import type { CardShown } from '../contract/index.ts';

const looks = ({ documentElement: own }: Document) => {
  const theme = THEMES.find((one) => one === own.getAttribute(THEME_ATTRIBUTE));
  const reduceMotion = own.getAttribute(REDUCE_MOTION_ATTRIBUTE);
  return {
    theme: schemeOf(theme ?? 'dark'),
    ...(reduceMotion !== null && { reduceMotion }),
  };
};

const sizeTo = (frame: HTMLIFrameElement, height: number) => {
  frame.style.height = `${height}px`;
  frame.classList.remove('invisible');
};

const sandboxed = ({ name, html, height }: CardShown) => {
  const frame = document.createElement('iframe');
  frame.setAttribute('sandbox', 'allow-scripts');
  frame.title = name;
  frame.className = 'invisible block h-0 w-full border-0';
  if (height !== null) sizeTo(frame, height);
  frame.srcdoc = html;
  return frame;
};

export const sandboxedCardFramesLayer = Layer.succeed(CardFrames)({
  show: (card, into, chat) =>
    Effect.gen(function* () {
      const run = Effect.runPromiseWith(yield* Effect.context<never>());
      const frame = yield* Effect.acquireRelease(
        Effect.sync(() => {
          const made = sandboxed(card);
          into.append(made);
          return made;
        }),
        (made) => Effect.sync(() => made.remove()),
      );
      const page = frame.contentWindow;
      if (page === null) return;
      yield* Effect.acquireRelease(
        Effect.sync(() => {
          const line = openCardLine(page, {
            [ASKED.begin]: () => ({
              protocolVersion: CARDS_PROTOCOL,
              hostInfo: { name: 'connect', version: '1.0.0' },
              hostCapabilities: { serverTools: {} },
              hostContext: looks(document),
            }),
            [TOLD.ready]: () => {
              line.tell(TOLD.input, { arguments: {} });
              line.tell(TOLD.result, {
                content: [],
                structuredContent: card.shown,
              });
            },
            [ASKED.tool]: ({ name: tool, arguments: args = {} }) =>
              run(
                Effect.mapError(
                  chat.call(tool, args),
                  ({ message }) => new Error(message),
                ),
              ),
            [TOLD.size]: ({ height }) => {
              sizeTo(frame, height);
              void run(chat.sized(height));
            },
          });
          return line;
        }),
        (line) => Effect.sync(line.close),
      );
    }),
});
