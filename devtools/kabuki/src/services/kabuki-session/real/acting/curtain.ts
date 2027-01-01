import { Duration, Effect } from 'effect';
import type { Scope } from 'effect';
import { madeOf } from '../page/mark.ts';
import type { Styles } from './motion.ts';

const COMES = 160;
const READ = 600;
const GOES = 240;

const FRAME: Styles = {
  position: 'fixed',
  inset: '0',
  width: 'auto',
  height: 'auto',
  margin: '0',
  padding: '0',
  border: '0',
  boxSizing: 'border-box',
  background: 'var(--background, Canvas)',
  color: 'var(--foreground, CanvasText)',
  fontFamily: 'var(--font-sans, system-ui, sans-serif)',
  pointerEvents: 'none',
  opacity: '0',
};

const WORDS: Styles = {
  position: 'absolute',
  left: '0',
  right: '0',
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  justifyContent: 'center',
  gap: '4px',
  padding: '24px',
  textAlign: 'center',
  textWrap: 'balance',
};

const OF: Styles = { fontSize: '15px', lineHeight: '1.4', opacity: '0.6' };

const NAME: Styles = {
  fontSize: '24px',
  lineHeight: '1.25',
  fontWeight: '600',
};

const sleep = (millis: number) => Effect.sleep(Duration.millis(millis));

export interface Title {
  readonly of: string | null;
  readonly name: string;
}

const TITLE = 320;

const roomBeside = (): Styles => {
  const strip = document
    .querySelector('[data-slot="states-strip"]')
    ?.getBoundingClientRect();
  const middle = innerWidth / 2;
  const isClear =
    strip === undefined ||
    strip.left > middle + TITLE / 2 ||
    strip.right < middle - TITLE / 2;
  if (isClear) return { top: '0', bottom: '0' };
  const below = innerHeight - strip.bottom;
  return strip.top > below
    ? { top: '0', bottom: `${innerHeight - strip.top}px` }
    : { top: `${strip.bottom}px`, bottom: '0' };
};

const nextFrame = Effect.callback<void>((resume) => {
  const asked = requestAnimationFrame(() => resume(Effect.void));
  return Effect.sync(() => cancelAnimationFrame(asked));
});

const isOverlay = (element: Element) =>
  element.querySelector('[data-slot="devtools-overlay"]') !== null;

const drawn = () => {
  const frame = madeOf(FRAME);
  const of = madeOf(OF);
  const name = madeOf(NAME);
  frame.ariaHidden = 'true';
  frame.popover = 'manual';
  frame.dataset['slot'] = 'devtools-curtain';
  const words = madeOf(WORDS);
  words.appendChild(of);
  words.appendChild(name);
  frame.appendChild(words);
  document.body.appendChild(frame);
  const fade = (opacity: number, millis: number) => {
    frame.style.transition = `opacity ${millis}ms ease-out`;
    frame.style.opacity = `${opacity}`;
  };
  let upSince: number | null = null;
  const raise = () => {
    frame.hidePopover?.();
    frame.showPopover?.();
  };
  const opened = ({ target, newState }: ToggleEvent) => {
    if (upSince === null || newState !== 'open' || target === frame) return;
    if (!(target instanceof Element) || isOverlay(target)) return;
    if (target.closest('[data-outside-app]') === null) raise();
  };
  const listener = (event: Event) => opened(event as ToggleEvent);
  addEventListener('toggle', listener, true);
  return {
    falls: (title: Title) =>
      Effect.suspend(() => {
        of.textContent = title.of;
        name.textContent = title.name;
        if (upSince !== null) return Effect.void;
        upSince = performance.now();
        raise();
        return Effect.gen(function* () {
          yield* nextFrame;
          Object.assign(words.style, roomBeside());
          fade(1, COMES);
          yield* sleep(COMES);
        });
      }),
    isRead: Effect.suspend(() =>
      upSince === null
        ? Effect.void
        : sleep(Math.max(0, READ - (performance.now() - upSince))),
    ),
    lifts: Effect.suspend(() => {
      if (upSince === null) return Effect.void;
      fade(0, GOES);
      return Effect.andThen(
        sleep(GOES),
        Effect.sync(() => {
          upSince = null;
          frame.hidePopover?.();
        }),
      );
    }),
    stop: () => {
      removeEventListener('toggle', listener, true);
      fade(0, GOES);
      setTimeout(() => frame.remove(), GOES);
    },
  };
};

interface Curtain {
  readonly falls: (title: Title) => Effect.Effect<void>;
  readonly isRead: Effect.Effect<void>;
  readonly lifts: Effect.Effect<void>;
}

export const NO_CURTAIN: Curtain = {
  falls: () => Effect.void,
  isRead: Effect.void,
  lifts: Effect.void,
};

export const curtain: Effect.Effect<Curtain, never, Scope.Scope> =
  Effect.suspend(() =>
    typeof document === 'undefined'
      ? Effect.succeed(NO_CURTAIN)
      : Effect.acquireRelease(Effect.sync(drawn), ({ stop }) =>
          Effect.sync(stop),
        ),
  );
