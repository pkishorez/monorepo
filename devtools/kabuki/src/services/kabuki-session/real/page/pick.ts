import { Effect } from 'effect';
import type { Path } from '@kestack/kabuki';
import type { AppRuntime, Box } from '@kestack/kabuki/app/types';
import type { Picked } from '../../../../server/rpc/session/contract/index.ts';
import { drawnAt } from '../app/now/place.ts';
import { instancesOf } from '../app/time/played.ts';

const BLUE = 'oklch(0.58 0.2 258)';
const OVERLAY =
  '[data-slot="devtools-overlay"],[data-slot="devtools-button"],[data-slot="devtools-pick"]';
const HELD = ['pointerdown', 'pointerup', 'mousedown', 'mouseup'];

const HINT: Partial<CSSStyleDeclaration> = {
  inset: 'auto',
  position: 'fixed',
  left: '50%',
  top: 'calc(env(safe-area-inset-top) + 12px)',
  transform: 'translateX(-50%)',
  display: 'flex',
  alignItems: 'center',
  gap: '12px',
  padding: '0 6px 0 16px',
  height: '44px',
  borderRadius: '22px',
  background: BLUE,
  color: 'white',
  font: '500 14px/44px ui-sans-serif, system-ui, sans-serif',
  whiteSpace: 'nowrap',
  boxShadow: '0 8px 24px rgb(0 0 0 / 0.2)',
  zIndex: '2147483647',
  margin: '0',
  border: '0',
};

const CANCEL: Partial<CSSStyleDeclaration> = {
  height: '32px',
  padding: '0 12px',
  borderRadius: '16px',
  border: '0',
  background: 'rgb(255 255 255 / 0.2)',
  color: 'inherit',
  font: 'inherit',
  lineHeight: '32px',
  cursor: 'pointer',
};

const HOVER: Partial<CSSStyleDeclaration> = {
  inset: 'auto',
  position: 'fixed',
  margin: '0',
  padding: '0',
  border: '0',
  left: '0',
  top: '0',
  boxSizing: 'border-box',
  borderRadius: '4px',
  boxShadow: `inset 0 0 0 2px ${BLUE}`,
  background: `color-mix(in oklch, ${BLUE} 10%, transparent)`,
  pointerEvents: 'none',
  zIndex: '2147483646',
  display: 'none',
};

const contains = ({ x, y, width, height }: Box, left: number, top: number) =>
  left >= x && left <= x + width && top >= y && top <= y + height;

interface Found {
  readonly address: string;
  readonly box: Box;
}

const innermostAt = (app: AppRuntime, left: number, top: number) => {
  const runtime = app.runtime;
  if (!runtime) return null;
  let best: Found | null = null;
  for (const { path } of instancesOf(runtime.snapshot)) {
    for (const { box } of drawnAt(runtime.at(path as Path))) {
      if (!contains(box, left, top)) continue;
      const area = box.width * box.height;
      if (best === null || area <= best.box.width * best.box.height)
        best = { address: path, box };
    }
  }
  return best;
};

const isOurs = (target: EventTarget | null) =>
  target instanceof Element && target.closest(OVERLAY) !== null;

const made = (tag: string, styles: Partial<CSSStyleDeclaration>) => {
  const one = document.createElement(tag);
  Object.assign(one.style, styles);
  return one;
};

const picking = (app: AppRuntime, done: (picked: Picked) => void) => {
  const hint = made('div', HINT);
  hint.dataset['slot'] = 'devtools-pick';
  hint.popover = 'manual';
  hint.setAttribute('role', 'status');
  const words = document.createElement('span');
  words.textContent = 'Tap what to inspect';
  const cancel = made('button', CANCEL) as HTMLButtonElement;
  cancel.type = 'button';
  cancel.textContent = 'Cancel';
  hint.appendChild(words);
  hint.appendChild(cancel);
  const hover = made('div', HOVER);
  hover.ariaHidden = 'true';
  hover.popover = 'manual';
  document.body.appendChild(hover);
  document.body.appendChild(hint);
  hover.showPopover?.();
  hint.showPopover?.();
  const held = (event: Event) => {
    if (isOurs(event.target)) return;
    event.preventDefault();
    event.stopPropagation();
  };
  const clicked = (event: MouseEvent) => {
    if (isOurs(event.target)) return;
    event.preventDefault();
    event.stopPropagation();
    done({
      address: innermostAt(app, event.clientX, event.clientY)?.address ?? null,
    });
  };
  const moved = (event: PointerEvent) => {
    const found =
      event.pointerType === 'mouse' && !isOurs(event.target)
        ? innermostAt(app, event.clientX, event.clientY)
        : null;
    if (found === null) {
      hover.style.display = 'none';
      return;
    }
    Object.assign(hover.style, {
      display: 'block',
      transform: `translate(${found.box.x}px, ${found.box.y}px)`,
      width: `${found.box.width}px`,
      height: `${found.box.height}px`,
    });
  };
  const pressed = (event: KeyboardEvent) => {
    if (event.key !== 'Escape') return;
    event.preventDefault();
    event.stopPropagation();
    done({ address: null });
  };
  cancel.addEventListener('click', () => done({ address: null }));
  for (const name of HELD) addEventListener(name, held, true);
  addEventListener('click', clicked, true);
  addEventListener('pointermove', moved, true);
  addEventListener('keydown', pressed, true);
  return () => {
    for (const name of HELD) removeEventListener(name, held, true);
    removeEventListener('click', clicked, true);
    removeEventListener('pointermove', moved, true);
    removeEventListener('keydown', pressed, true);
    hover.remove();
    hint.remove();
  };
};

export const pickOn = (app: AppRuntime): Effect.Effect<Picked> =>
  typeof document === 'undefined'
    ? Effect.succeed({ address: null })
    : Effect.callback<Picked>((resume) => {
        const stop = picking(app, (picked) => {
          stop();
          resume(Effect.succeed(picked));
        });
        return Effect.sync(stop);
      });
