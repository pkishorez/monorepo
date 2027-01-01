import { Duration, Effect } from 'effect';
import type { Scope } from 'effect';
import type { FlowStage, Touch } from '@kestack/kabuki/fake/types';
import { madeOf } from '../page/mark.ts';
import { GO, makeCursor } from './cursor.ts';
import { makeHighlight } from './highlight.ts';
import type { Styles } from './motion.ts';
import type { FlowSound } from '../../../../server/rpc/session/contract/index.ts';
import { DOWN, makePress } from './press.ts';
import { makeRipple } from './ripple.ts';
import { glideTo } from './scroll.ts';

const PRESS = { Click: 240, Type: 240, Hold: 600 };
const KEY = { least: 62, more: 46, afterSpace: 34 };
const BEFORE_TYPING = 180;
const GONE = 180;

const FRAME: Styles = {
  position: 'fixed',
  inset: '0',
  width: 'auto',
  height: 'auto',
  margin: '0',
  padding: '0',
  border: '0',
  background: 'none',
  overflow: 'hidden',
  pointerEvents: 'none',
  zIndex: '2147483647',
  transition: 'opacity 180ms',
};

const uneven = (at: number) => {
  const far = Math.sin(at * 12.9898) * 43_758.5453;
  return far - Math.floor(far);
};

const keyOf = (field: Element) => {
  const typed = (field as HTMLInputElement).value;
  const by = uneven(typed.length);
  return {
    tune: 0.92 + by * 0.16,
    takes:
      KEY.least + by * KEY.more + (typed.endsWith(' ') ? KEY.afterSpace : 0),
  };
};

const pressedBy = (element: Element) =>
  element.closest('button, a, [role="button"]') ?? element;

const drawn = (clock: FlowStage['clock']) => {
  const frame = madeOf(FRAME);
  frame.ariaHidden = 'true';
  frame.popover = 'manual';
  frame.dataset['outsideApp'] = '';
  frame.dataset['slot'] = 'devtools-pointer';
  const highlight = makeHighlight();
  const ripple = makeRipple();
  const cursor = makeCursor();
  const press = makePress();
  for (const { element } of [highlight, ripple, cursor])
    frame.appendChild(element);
  document.body.appendChild(frame);
  const raise = () => {
    frame.hidePopover?.();
    frame.showPopover?.();
  };
  const opened = (event: Event) => {
    const { target } = event;
    if (!(target instanceof Element) || touch === undefined) return;
    if (target.closest('[data-outside-app]') !== null) return;
    if ((event as ToggleEvent).newState === 'open') raise();
  };
  addEventListener('toggle', opened, true);

  let touch: Touch | undefined;
  let since = 0;
  let drawnAt = clock.now();
  let asked = 0;
  const draw = () => {
    asked = requestAnimationFrame(draw);
    const now = clock.now();
    const passed = now - drawnAt;
    drawnAt = now;
    if (touch === undefined) return;
    const depth = press.draw(now);
    const isDown = touch.phase === 'Presses' && now - since >= DOWN;
    highlight.draw(touch, isDown, passed);
    ripple.draw(now, passed);
    cursor.draw(touch, now - since, passed, depth);
  };
  draw();

  const gone = () => {
    cancelAnimationFrame(asked);
    press.lifted();
    frame.remove();
  };
  return {
    shows: (next: Touch) => {
      touch = next;
      frame.style.opacity = '1';
      since = clock.now();
      if (next.phase === 'Presses') {
        const pressed = { ...next, element: pressedBy(next.element) };
        ripple.begins(pressed, since, PRESS[next.act]);
        press.goesDown(pressed, since);
      }
      if (next.phase !== 'Goes') return;
      cursor.leaves();
      raise();
    },
    rests: () => {
      press.lifted();
      frame.style.opacity = '0';
    },
    letsGo: () => press.goesUp(clock.now()),
    stop: () => {
      press.goesUp(clock.now());
      removeEventListener('toggle', opened, true);
      const fading = frame.animate?.(
        { opacity: 0 },
        { duration: GONE, fill: 'forwards' },
      );
      if (fading === undefined) return gone();
      fading.onfinish = gone;
      fading.oncancel = gone;
    },
  };
};

type OnSound = (sound: FlowSound, tune: number) => void;

const acted =
  (
    clock: FlowStage['clock'],
    page: ReturnType<typeof drawn>,
    onSound: OnSound,
  ) =>
  (touch: Touch): Effect.Effect<void> => {
    const { act, phase, element } = touch;
    const wait = (millis: number) => clock.sleep(Duration.millis(millis));
    const shown = Effect.sync(() => page.shows(touch));
    switch (phase) {
      case 'Seeks':
        return Effect.andThen(shown, glideTo(clock, element));
      case 'Goes':
        return Effect.andThen(shown, wait(GO));
      case 'Presses':
        return Effect.gen(function* () {
          yield* shown;
          yield* wait(DOWN);
          onSound('down', 1);
          yield* wait(PRESS[act] - DOWN);
          page.letsGo();
          onSound('up', 1);
          if (act === 'Type') yield* wait(BEFORE_TYPING);
        });
      case 'Types':
        return Effect.gen(function* () {
          yield* shown;
          const { tune, takes } = keyOf(element);
          onSound('key', tune);
          yield* wait(takes);
        });
      case 'Leaves':
        return shown;
    }
  };

interface Hands {
  readonly acts: (touch: Touch) => Effect.Effect<void>;
  readonly rest: Effect.Effect<void>;
}

export const NO_HANDS: Hands = { acts: () => Effect.void, rest: Effect.void };

export const acting = (
  clock: FlowStage['clock'],
  onSound: OnSound,
): Effect.Effect<Hands, never, Scope.Scope> =>
  typeof document === 'undefined'
    ? Effect.succeed(NO_HANDS)
    : Effect.map(
        Effect.acquireRelease(
          Effect.sync(() => drawn(clock)),
          ({ stop }) => Effect.sync(stop),
        ),
        (page) => ({
          acts: acted(clock, page, onSound),
          rest: Effect.sync(page.rests),
        }),
      );
