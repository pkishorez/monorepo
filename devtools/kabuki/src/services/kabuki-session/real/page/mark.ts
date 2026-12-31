import { Effect, Stream } from 'effect';
import type { Path } from '@kestack/kabuki';
import type { AppRuntime, Box } from '@kestack/kabuki/app/types';
import type { AtAsked } from '../../../../server/rpc/session/contract/index.ts';
import { drawnAt } from '../app/now/place.ts';

export const BLUE = 'oklch(0.58 0.2 258)';
const SMALL = 160;
const TAG = 20;
const IN_SIGHT = 64;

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

const OUTLINE: Partial<CSSStyleDeclaration> = {
  position: 'absolute',
  left: '0',
  top: '0',
  boxSizing: 'border-box',
  borderRadius: '4px',
  boxShadow: `inset 0 0 0 2px ${BLUE}`,
  background: `color-mix(in oklch, ${BLUE} 10%, transparent)`,
};

const NAME: Partial<CSSStyleDeclaration> = {
  position: 'absolute',
  right: '0',
  height: `${TAG}px`,
  padding: '0 6px',
  background: BLUE,
  color: 'white',
  font: `500 11px/${TAG}px ui-sans-serif, system-ui, sans-serif`,
  whiteSpace: 'nowrap',
};

export const madeOf = (styles: Partial<CSSStyleDeclaration>) => {
  const made = document.createElement('div');
  Object.assign(made.style, styles);
  return made;
};

const free = () => {
  const overlay = document
    .querySelector('[data-slot="devtools-overlay"]:not([data-away])')
    ?.getBoundingClientRect();
  const whole = { right: innerWidth, bottom: innerHeight };
  if (!overlay) return whole;
  return overlay.left > 0
    ? { ...whole, right: overlay.left }
    : { ...whole, bottom: overlay.top };
};

type Free = ReturnType<typeof free>;

const inSight = ({ x, y, width, height }: Box, { right, bottom }: Free) =>
  y >= 0 &&
  x < right &&
  x + width > 0 &&
  y + Math.min(height, IN_SIGHT) <= bottom;

const sheet = (name: string) => {
  const outline = madeOf(OUTLINE);
  const tag = madeOf(NAME);
  tag.textContent = name;
  outline.appendChild(tag);
  return {
    outline,
    show: ({ x, y, width, height }: Box, { bottom }: Free) => {
      Object.assign(outline.style, {
        transform: `translate(${x}px, ${y}px)`,
        width: `${width}px`,
        height: `${height}px`,
      });
      const small = width < SMALL || height < TAG * 2;
      const below = y + height + TAG <= bottom;
      Object.assign(tag.style, {
        top: small ? (below ? '100%' : 'auto') : '0',
        bottom: small && !below ? '100%' : 'auto',
        borderRadius: small ? '3px' : '0 4px 0 4px',
      });
    },
  };
};

const marked = (app: AppRuntime, address: string) => {
  if (typeof document === 'undefined') return () => {};
  const instanceNow = () => app.runtime?.at(address as Path);
  const name = instanceNow()?.snapshot().actor ?? address;
  const frame = madeOf(FRAME);
  frame.ariaHidden = 'true';
  frame.popover = 'manual';
  document.body.appendChild(frame);
  frame.showPopover?.();
  const sheets: Array<ReturnType<typeof sheet>> = [];
  let edge = '';
  let revealed = false;
  let asked = 0;
  const follow = () => {
    asked = requestAnimationFrame(follow);
    const here = free();
    const drawn = drawnAt(instanceNow());
    const edgeNow = `${here.right} ${here.bottom}`;
    if (!revealed && edge === edgeNow && drawn[0]) {
      revealed = true;
      if (!drawn.some(({ box }) => inSight(box, here))) drawn[0].place.reveal();
    }
    edge = edgeNow;
    Object.assign(frame.style, {
      right: `${innerWidth - here.right}px`,
      bottom: `${innerHeight - here.bottom}px`,
    });
    while (sheets.length < drawn.length) {
      const made = sheet(name);
      sheets.push(made);
      frame.appendChild(made.outline);
    }
    for (const one of sheets.splice(drawn.length)) one.outline.remove();
    drawn.forEach(({ box }, at) => sheets[at]!.show(box, here));
  };
  follow();
  return () => {
    cancelAnimationFrame(asked);
    frame.remove();
  };
};

export const markOf = (
  app: AppRuntime,
  { address }: AtAsked,
): Stream.Stream<void> =>
  Stream.scoped(
    Stream.fromEffect(
      Effect.acquireRelease(
        Effect.sync(() => marked(app, address)),
        (unmark) => Effect.sync(unmark),
      ),
    ),
  ).pipe(Stream.flatMap(() => Stream.never));
