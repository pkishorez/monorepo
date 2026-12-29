import { bindPersistentLayer } from '@ui-sdk/core';
import { SlidersHorizontalIcon, XIcon } from 'lucide-react';
import { animate, motion, useMotionValue, useTransform } from 'motion/react';
import type { AnimationPlaybackControls } from 'motion/react';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Button } from '@kestack/web-platform/ui/components/button';
import { SPRING, cn, useLarge } from '@kestack/web-platform/ui/foundations';
import type { OverlayShape } from '../shape.ts';
import { OPENS_PAST, widthWithin } from '../shared/index.ts';
import { Edge } from './edge.tsx';
import { useThreeFingers } from './three-fingers.ts';
import type { Thrown } from './three-fingers.ts';
import { isStill } from './still.ts';

type BodyProps = ViewPropsOf<typeof OverlayShape> & {
  readonly link: ReactNode;
  readonly inspector: ReactNode;
};

const hasFocus = (element: HTMLElement | null) =>
  element?.contains(document.activeElement) === true;

export function Body(props: BodyProps) {
  const [target, setTarget] = useState<HTMLElement | null>(null);
  useLayoutEffect(() => setTarget(document.body), []);
  return target === null ? null : createPortal(<Frame {...props} />, target);
}

function Frame({ model, state, send, link, inspector }: BodyProps) {
  const large = useLarge();
  const frame = useRef<HTMLDivElement>(null);
  const sheet = useRef<HTMLDivElement>(null);
  const open = state._tag !== 'Closed';
  const shown = large ? open : state._tag === 'Open';
  const [width, setWidth] = useState(model.width);
  const [settled, setSettled] = useState(shown);
  const away = useMotionValue(0);
  const thrown = useRef<Thrown | null>(null);
  const moving = useRef<AnimationPlaybackControls | null>(null);
  const pulled = useThreeFingers({
    enabled: !large && !shown,
    onOpen: (flick) => {
      thrown.current = flick;
      send({ _tag: 'Opened' });
    },
  });
  const y = useTransform(() => away.get() - pulled.get());
  const label = useTransform(
    pulled,
    [0, Math.max(1, globalThis.innerHeight * OPENS_PAST)],
    [0, 1],
  );

  useLayoutEffect(() => setWidth(model.width), [model.width]);

  const rest = (on: boolean) =>
    on ? 0 : large ? (sheet.current?.offsetWidth ?? width) + 1 : innerHeight;

  useLayoutEffect(() => {
    const at = frame.current;
    if (at === null) return;
    at.showPopover?.();
    return bindPersistentLayer(at);
  }, []);

  const latest = useRef(shown);
  latest.current = shown;
  useLayoutEffect(() => {
    const place = () => {
      moving.current?.stop();
      away.jump(rest(latest.current));
      setSettled(latest.current);
    };
    place();
    addEventListener('resize', place);
    return () => removeEventListener('resize', place);
  }, [large]);

  const was = useRef(shown);
  useLayoutEffect(() => {
    if (was.current === shown) return;
    was.current = shown;
    if (shown) sheet.current?.focus({ preventScroll: true });
    else if (hasFocus(sheet.current)) sheet.current?.blur();
    const from = thrown.current;
    thrown.current = null;
    moving.current?.stop();
    if (from !== null) {
      away.jump(innerHeight - pulled.get());
      pulled.jump(0);
    }
    if (isStill()) {
      away.jump(rest(shown));
      setSettled(shown);
      return;
    }
    if (!shown) setSettled(false);
    moving.current = animate(away, rest(shown), {
      ...SPRING,
      ...(from === null ? {} : { velocity: -from.velocity }),
      onComplete: () => setSettled(shown),
    });
  }, [shown]);

  useEffect(() => {
    if (!large || !shown || !settled) return;
    const page = document.body.style;
    const before = page.paddingRight;
    page.paddingRight = `${width}px`;
    return () => {
      page.paddingRight = before;
    };
  }, [large, shown, settled, width]);

  return (
    <div
      ref={frame}
      popover="manual"
      className="pointer-events-none fixed inset-0 m-0 size-auto max-h-none max-w-none overflow-visible border-0 bg-transparent p-0 text-foreground"
    >
      {large && model.button && (
        <button
          type="button"
          inert={open}
          data-away={open ? '' : undefined}
          onClick={() => send({ _tag: 'Opened' })}
          aria-label="Open DevTools"
          title={`Open DevTools (${model.shortcut})`}
          className="pointer-events-auto absolute right-3 bottom-3 grid size-11 place-items-center rounded-full border border-border bg-popover text-muted-foreground shadow-popup transition-[opacity,scale,color] duration-200 ease-out hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring active:scale-97 data-away:pointer-events-none data-away:scale-96 data-away:opacity-0"
        >
          <SlidersHorizontalIcon aria-hidden className="size-4" />
        </button>
      )}
      {!large && state._tag === 'Aside' && (
        <button
          type="button"
          data-slot="devtools-back"
          onClick={() => send({ _tag: 'Opened' })}
          className="pointer-events-auto absolute bottom-[max(0.75rem,var(--safe-bottom,env(safe-area-inset-bottom)))] left-1/2 flex h-11 -translate-x-1/2 touch-manipulation items-center gap-2 rounded-full border border-border bg-popover px-4 text-label shadow-popup focus-visible:outline-2 focus-visible:outline-ring active:scale-97"
        >
          <SlidersHorizontalIcon aria-hidden className="size-4" />
          Back to DevTools
        </button>
      )}
      <motion.div
        ref={sheet}
        role="region"
        aria-label="DevTools"
        tabIndex={-1}
        inert={!shown}
        data-slot="devtools-overlay"
        data-away={shown ? undefined : ''}
        style={large ? { x: away, width } : { y }}
        onKeyDown={(event) => {
          if (event.key !== 'Escape' || event.defaultPrevented) return;
          if (sheet.current?.querySelector('[data-slot=stack-over]')) return;
          event.preventDefault();
          send({ _tag: 'Closed' });
        }}
        className={cn(
          'pointer-events-auto absolute flex flex-col bg-popover text-popover-foreground outline-none will-change-transform data-away:pointer-events-none',
          large
            ? 'inset-y-0 right-0 border-l border-border'
            : 'inset-x-0 top-0 h-dvh pt-(--safe-top,env(safe-area-inset-top)) shadow-popup data-away:rounded-t-sheet',
        )}
      >
        {large && (
          <Edge
            width={width}
            onResize={(next) => setWidth(widthWithin(next, innerWidth))}
            onResized={(next) =>
              send({ _tag: 'Resized', width: widthWithin(next, innerWidth) })
            }
          />
        )}
        {!large && !shown && (
          <motion.div
            aria-hidden
            style={{ opacity: label }}
            className="pointer-events-none absolute inset-x-0 top-4 text-center text-label text-muted-foreground"
          >
            DevTools
          </motion.div>
        )}
        <div className="flex shrink-0 items-start gap-1 border-b border-border pr-1 pl-3">
          <div className="flex min-w-0 flex-1">{link}</div>
          <Button
            variant="ghost"
            size="icon"
            aria-label="Close DevTools"
            className="mt-0.5"
            onClick={() => send({ _tag: 'Closed' })}
          >
            <XIcon aria-hidden />
          </Button>
        </div>
        <div className="relative flex min-h-0 flex-1 flex-col pb-(--safe-bottom,env(safe-area-inset-bottom))">
          {inspector}
        </div>
      </motion.div>
    </div>
  );
}
