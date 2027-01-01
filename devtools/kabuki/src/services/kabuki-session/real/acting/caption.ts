import { Duration, Effect } from 'effect';
import type { Scope } from 'effect';
import { madeOf } from '../page/mark.ts';
import type { Styles } from './motion.ts';

const COMES = 200;
const SHORTEST = 600;
const A_WORD = 70;
const LONGEST = 1_300;
const SETTLES = 300;
const CLOSES = 500;
const STAYS = 1_500;

const FRAME: Styles = {
  position: 'fixed',
  inset: 'calc(env(safe-area-inset-top, 0px) + 8px) 0 auto',
  width: 'fit-content',
  maxWidth: 'min(360px, calc(100vw - 112px))',
  height: 'auto',
  margin: '0 auto',
  padding: '8px 14px',
  border: '0',
  boxSizing: 'border-box',
  borderRadius: '18px',
  background: 'var(--foreground, CanvasText)',
  color: 'var(--background, Canvas)',
  boxShadow: '0 4px 20px rgb(0 0 0 / 0.3)',
  fontFamily: 'var(--font-sans, system-ui, sans-serif)',
  fontSize: '14px',
  lineHeight: '1.35',
  fontWeight: '600',
  textAlign: 'center',
  textWrap: 'balance',
  overflow: 'hidden',
  pointerEvents: 'none',
  opacity: '0',
};

const drawn = () => {
  const frame = madeOf(FRAME);
  frame.ariaHidden = 'true';
  frame.popover = 'manual';
  frame.dataset['outsideApp'] = '';
  frame.dataset['slot'] = 'devtools-caption';
  document.body.appendChild(frame);
  let stays = 0;
  const fade = (opacity: number, after = 0) => {
    frame.style.transition = `opacity ${COMES}ms ease-out ${after}ms`;
    frame.style.opacity = `${opacity}`;
  };
  const says = (words: string) => {
    frame.textContent = words;
    frame.hidePopover?.();
    frame.showPopover?.();
    void frame.offsetWidth;
    fade(1);
  };
  return {
    begins: (name: string) =>
      Effect.suspend(() => {
        says(name);
        const words = name.split(' ').length;
        return Effect.sleep(
          Duration.millis(Math.min(LONGEST, SHORTEST + words * A_WORD)),
        );
      }),
    ends: (name: string) =>
      Effect.gen(function* () {
        yield* Effect.sleep(Duration.millis(SETTLES));
        says(`✓ ${name}`);
        fade(0, STAYS);
        yield* Effect.sleep(Duration.millis(CLOSES));
      }),
    closes: (name: string) =>
      Effect.sync(() => {
        says(`✓ Done · ${name}`);
        fade(0, STAYS);
        stays = STAYS;
      }),
    goes: Effect.sync(() => fade(0)),
    stop: () => {
      fade(0, stays);
      setTimeout(() => frame.remove(), stays + COMES);
    },
  };
};

type Caption = Omit<ReturnType<typeof drawn>, 'stop'>;

export const NO_CAPTION: Caption = {
  begins: () => Effect.void,
  ends: () => Effect.void,
  closes: () => Effect.void,
  goes: Effect.void,
};

export const caption: Effect.Effect<Caption, never, Scope.Scope> =
  Effect.suspend(() =>
    typeof document === 'undefined'
      ? Effect.succeed(NO_CAPTION)
      : Effect.acquireRelease(Effect.sync(drawn), ({ stop }) =>
          Effect.sync(stop),
        ),
  );
