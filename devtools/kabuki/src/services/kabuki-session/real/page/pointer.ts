import { Effect } from 'effect';
import type { Scope } from 'effect';
import type { FlowStage, Touch } from '@kestack/kabuki/fake/types';
import { madeOf } from './mark.ts';

const SIZE = 30;
const TIP = 3.5;
const INTO_FIELD = 56;
const BLOOM = 10;
const RIPPLE = 520;
const GONE = 180;

const ARROW = `<svg width="${SIZE}" height="${SIZE}" viewBox="0 0 24 24" fill="white" stroke="rgb(0 0 0 / 0.7)" stroke-width="1.25" stroke-linejoin="round" style="display:block;overflow:visible"><path d="M4.1 2.9 20.3 9.6c1.1.5 1.1 2-.1 2.4l-6.4 2.1-2.5 6.3c-.5 1.1-2 1.1-2.4-.1L2.7 4.3c-.3-1 .5-1.8 1.4-1.4Z"/></svg>`;

const FRAME: Partial<CSSStyleDeclaration> = {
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
};

const PLACED: Partial<CSSStyleDeclaration> = {
  position: 'absolute',
  left: '0',
  top: '0',
  boxSizing: 'border-box',
  opacity: '0',
};

const CURSOR: Partial<CSSStyleDeclaration> = {
  ...PLACED,
  left: `${-TIP}px`,
  top: `${-TIP}px`,
  transformOrigin: `${TIP}px ${TIP}px`,
  filter: 'drop-shadow(0 3px 6px rgb(0 0 0 / 0.35))',
};

const WAVE: Partial<CSSStyleDeclaration> = {
  position: 'absolute',
  borderRadius: '50%',
  background:
    'radial-gradient(closest-side, currentColor 70%, color-mix(in srgb, currentColor 40%, transparent) 88%, transparent)',
};

interface Point {
  readonly x: number;
  readonly y: number;
}

const clamp = (value: number, least: number, most: number) =>
  Math.min(most, Math.max(least, value));

const share = (passed: number, whole: number) => clamp(passed / whole, 0, 1);

const settling = (at: number) => 1 - (1 - at) ** 3;

const gliding = (at: number) => {
  const t = at ** 0.75;
  return t ** 3 * (10 - 15 * t + 6 * t * t);
};

const aimAt = (element: Element, act: Touch['act']): Point => {
  const { x, y, width, height } = element.getBoundingClientRect();
  const into = act === 'Type' ? Math.min(width / 2, INTO_FIELD) : width / 2;
  return { x: x + into, y: y + height / 2 };
};

const along = (from: Point, to: Point, at: number): Point => {
  const [dx, dy] = [to.x - from.x, to.y - from.y];
  const far = Math.hypot(dx, dy) || 1;
  const isRightOfMiddle = (from.x + to.x) / 2 > innerWidth / 2;
  const inwards = dy > 0 === isRightOfMiddle ? -1 : 1;
  const bow = inwards * Math.min(36, far * 0.1) * Math.sin(Math.PI * at);
  return {
    x: from.x + dx * at + (dy / far) * bow,
    y: from.y + dy * at - (dx / far) * bow,
  };
};

const isFrame = (element: Element) => {
  const { borderTopWidth, borderTopLeftRadius } = getComputedStyle(element);
  return (
    Number.parseFloat(borderTopWidth) > 0 &&
    Number.parseFloat(borderTopLeftRadius) > 0
  );
};

const fieldAround = (element: Element): Element => {
  let around: Element | null = element;
  for (let up = 0; around !== null && up < 5; up++) {
    if (isFrame(around)) return around;
    around = around.parentElement;
  }
  return element;
};

const styler = (element: HTMLElement) => {
  let last = '';
  return (styles: Partial<CSSStyleDeclaration>) => {
    const next = JSON.stringify(styles);
    if (next === last) return;
    last = next;
    Object.assign(element.style, styles);
  };
};

const easer = (value: number) => ({
  value,
  to(target: number, passed: number, takes: number) {
    this.value += (target - this.value) * (1 - Math.exp((-passed * 3) / takes));
    if (Math.abs(target - this.value) < 0.001) this.value = target;
    return this.value;
  },
});

const makeCursor = () => {
  const element = madeOf(CURSOR);
  element.innerHTML = ARROW;
  const show = styler(element);
  const seen = easer(0);
  const size = easer(1);
  const lean = easer(0);
  let at: Point = { x: innerWidth * 0.6, y: innerHeight * 0.7 };
  let from = at;
  return {
    element,
    leaves: () => void (from = at),
    draw: (
      { act, phase, element: target, takes }: Touch,
      since: number,
      passed: number,
    ) => {
      const before = at;
      const isThere = target.isConnected && phase !== 'Leaves';
      if (isThere) {
        const to = aimAt(target, act);
        const far = Math.hypot(to.x - from.x, to.y - from.y);
        const travels = Math.min(takes, 320 + far * 0.8);
        const isOnItsWay =
          phase === 'Goes' &&
          !matchMedia('(prefers-reduced-motion: reduce)').matches;
        at = isOnItsWay
          ? along(from, to, gliding(share(since - (takes - travels), travels)))
          : to;
      }
      const isDown = phase === 'Presses' && since < takes;
      const isTyping = act === 'Type' && phase === 'Presses' && !isDown;
      const speed = passed > 0 ? (at.x - before.x) / passed : 0;
      seen.to(isTyping ? 0 : 1, passed, isTyping ? 160 : 260);
      size.to(isDown ? 0.8 : isTyping ? 0.6 : 1, passed, isDown ? 110 : 240);
      lean.to(clamp(speed * 9, -10, 10), passed, 160);
      show({
        opacity: seen.value.toFixed(3),
        transform: `translate(${at.x.toFixed(1)}px, ${at.y.toFixed(1)}px) rotate(${lean.value.toFixed(2)}deg) scale(${size.value.toFixed(3)})`,
      });
    },
  };
};

const makeRipple = () => {
  const element = madeOf({ ...PLACED, overflow: 'hidden' });
  const wave = madeOf(WAVE);
  element.appendChild(wave);
  const show = styler(element);
  const spread = styler(wave);
  const seen = easer(1);
  let shape: Partial<CSSStyleDeclaration> = {};
  let across = 0;
  let pressed:
    | { readonly button: Element; readonly at: number; readonly takes: number }
    | undefined;
  const measure = (button: Element) => {
    const { x, y, width, height } = button.getBoundingClientRect();
    const { color, borderTopLeftRadius } = getComputedStyle(button);
    const isRound = Number.parseFloat(borderTopLeftRadius) > 0;
    across = Math.hypot(width, height) * 1.25;
    shape = {
      transform: `translate(${x}px, ${y}px)`,
      width: `${width}px`,
      height: `${height}px`,
      borderRadius: isRound ? borderTopLeftRadius : '8px',
      color,
    };
  };
  return {
    element,
    begins: ({ element: button, act, takes }: Touch, now: number) => {
      if (act === 'Type') return;
      seen.value = 1;
      pressed = { button, at: now, takes: act === 'Hold' ? takes : RIPPLE };
    },
    draw: (now: number, passed: number) => {
      if (pressed === undefined) return;
      const { button, at, takes } = pressed;
      const grown = share(now - at, takes);
      const faded = share(now - at - takes * 0.45, RIPPLE * 0.7);
      const isInFront =
        button.isConnected && button.closest('[inert]') === null;
      if (isInFront) measure(button);
      seen.to(isInFront ? 1 : 0, passed, 110);
      show({
        ...shape,
        opacity: (0.32 * (1 - faded) * seen.value).toFixed(3),
      });
      spread({
        width: `${across}px`,
        height: `${across}px`,
        left: `calc(50% - ${across / 2}px)`,
        top: `calc(50% - ${across / 2}px)`,
        transform: `scale(${(0.08 + 0.92 * settling(grown)).toFixed(3)})`,
      });
      if (faded === 1) pressed = undefined;
    },
  };
};

const makeHighlight = () => {
  const element = madeOf(PLACED);
  const show = styler(element);
  const seen = easer(0);
  let last: Partial<CSSStyleDeclaration> = {};
  return {
    element,
    draw: (
      { act, phase, element: field, takes }: Touch,
      since: number,
      passed: number,
    ) => {
      const isOn =
        act === 'Type' &&
        phase === 'Presses' &&
        since >= takes * 0.5 &&
        field.isConnected;
      seen.to(isOn ? 1 : 0, passed, isOn ? 260 : 200);
      if (!isOn) return show({ ...last, opacity: seen.value.toFixed(3) });
      const framed = fieldAround(field);
      const { x, y, width, height } = framed.getBoundingClientRect();
      const { color, borderTopLeftRadius } = getComputedStyle(framed);
      const out = BLOOM * (1 - seen.value);
      last = {
        transform: `translate(${(x - out).toFixed(1)}px, ${(y - out).toFixed(1)}px)`,
        width: `${(width + out * 2).toFixed(1)}px`,
        height: `${(height + out * 2).toFixed(1)}px`,
        borderRadius: `calc(${borderTopLeftRadius} + ${out.toFixed(1)}px)`,
        boxShadow: `inset 0 0 0 1.5px color-mix(in srgb, ${color} 70%, transparent), 0 0 24px 2px color-mix(in srgb, ${color} 18%, transparent)`,
      };
      show({ ...last, opacity: seen.value.toFixed(3) });
    },
  };
};

const pointing = (clock: FlowStage['clock']) => {
  const frame = madeOf(FRAME);
  frame.ariaHidden = 'true';
  frame.popover = 'manual';
  frame.dataset['outsideApp'] = '';
  frame.dataset['slot'] = 'devtools-pointer';
  const highlight = makeHighlight();
  const ripple = makeRipple();
  const cursor = makeCursor();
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
    highlight.draw(touch, now - since, passed);
    ripple.draw(now, passed);
    cursor.draw(touch, now - since, passed);
  };
  draw();

  return {
    onTouch: (next: Touch) => {
      touch = next;
      since = clock.now();
      if (next.phase === 'Presses') ripple.begins(next, since);
      if (next.phase !== 'Goes') return;
      cursor.leaves();
      raise();
    },
    stop: () => {
      cancelAnimationFrame(asked);
      removeEventListener('toggle', opened, true);
      const gone = frame.animate?.({ opacity: 0 }, GONE);
      if (gone === undefined) return frame.remove();
      gone.onfinish = () => frame.remove();
      gone.oncancel = () => frame.remove();
    },
  };
};

export const pointer = (
  clock: FlowStage['clock'],
): Effect.Effect<(touch: Touch) => void, never, Scope.Scope> =>
  typeof document === 'undefined'
    ? Effect.succeed(() => {})
    : Effect.map(
        Effect.acquireRelease(
          Effect.sync(() => pointing(clock)),
          ({ stop }) => Effect.sync(stop),
        ),
        ({ onTouch }) => onTouch,
      );
