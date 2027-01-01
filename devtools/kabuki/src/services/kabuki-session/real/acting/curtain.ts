import { Duration, Effect } from 'effect';
import type { Scope } from 'effect';
import { madeOf } from '../page/mark.ts';
import type { Styles } from './motion.ts';

const COMES = 300;
const READ = 1_500;
const GOES = 300;

const FRAME: Styles = {
  position: 'fixed',
  inset: '0',
  width: 'auto',
  height: 'auto',
  margin: '0',
  padding: '0',
  border: '0',
  boxSizing: 'border-box',
  background: 'rgb(0 0 0 / 0.9)',
  color: 'white',
  fontFamily: 'var(--font-sans, system-ui, sans-serif)',
  pointerEvents: 'none',
  opacity: '0',
};

const WORDS: Styles = {
  position: 'absolute',
  left: '0',
  right: '0',
  top: 'calc(env(safe-area-inset-top, 0px) + 56px)',
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  gap: '4px',
  padding: '0 24px',
  textAlign: 'center',
  textWrap: 'balance',
};

const OF: Styles = { fontSize: '15px', lineHeight: '1.4', opacity: '0.7' };

const NAME: Styles = {
  fontSize: '28px',
  lineHeight: '1.25',
  fontWeight: '600',
};

const sleep = (millis: number) => Effect.sleep(Duration.millis(millis));

export interface Title {
  readonly of: string | null;
  readonly name: string;
}

const nextFrame = Effect.callback<void>((resume) => {
  const asked = requestAnimationFrame(() => resume(Effect.void));
  return Effect.sync(() => cancelAnimationFrame(asked));
});

const drawn = () => {
  const frame = madeOf(FRAME);
  const of = madeOf(OF);
  const name = madeOf(NAME);
  frame.ariaHidden = 'true';
  frame.popover = 'manual';
  frame.dataset['outsideApp'] = '';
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
    if (!(target instanceof Element)) return;
    if (target.closest('[data-slot="devtools-pointer"]') === null) raise();
  };
  const listener = (event: Event) => opened(event as ToggleEvent);
  addEventListener('toggle', listener, true);
  return {
    falls: (title: Title) =>
      Effect.suspend(() => {
        of.textContent = ['Preparing', title.of].filter(Boolean).join(' · ');
        name.textContent = title.name;
        if (upSince !== null) return Effect.void;
        upSince = performance.now();
        raise();
        return Effect.gen(function* () {
          yield* nextFrame;
          fade(1, COMES);
          yield* sleep(COMES);
        });
      }),
    isRead: Effect.suspend(() =>
      upSince === null
        ? Effect.void
        : sleep(Math.max(0, COMES + READ - (performance.now() - upSince))),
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
