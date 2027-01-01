import { bindPersistentLayer } from '@ui-sdk/core';
import { XIcon } from 'lucide-react';
import { motion, useMotionValue } from 'motion/react';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';
import type { Spot } from '@kestack/kabuki/fake/types';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Button } from '@kestack/web-platform/ui/components/button';
import { cn, useLarge } from '@kestack/web-platform/ui/foundations';
import type { OverlayShape } from '../shape.ts';
import { cardAt, isPressed, shortcutKeys } from '../shared/index.ts';
import { FloatingButton, ROOM_CLASS } from './button.tsx';
import { keepOnTop } from './keep-on-top.ts';
import { useLit } from './lit.tsx';
import { PutAway } from './put-away.tsx';

type BodyProps = ViewPropsOf<typeof OverlayShape> & {
  readonly flows: ReactNode;
  readonly strip: ReactNode;
  readonly component: ReadonlyArray<Spot> | null;
};

const hasFocus = (element: HTMLElement | null) =>
  element?.contains(document.activeElement) === true;

export function Body(props: BodyProps) {
  const [target, setTarget] = useState<HTMLElement | null>(null);
  useLayoutEffect(() => setTarget(document.body), []);
  return target === null ? null : createPortal(<Frame {...props} />, target);
}

function Frame({ model, state, send, flows, strip, component }: BodyProps) {
  const large = useLarge();
  const frame = useRef<HTMLDivElement>(null);
  const sheet = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  const isOpen = state._tag === 'Open';
  const isStrip = isOpen && component !== null;
  const shown = isOpen && !isStrip;
  const { hole, side } = useLit(isStrip ? component : null, bar);
  const y = useMotionValue(0);
  const { shortcut } = model;

  useEffect(() => {
    const keys = shortcutKeys(shortcut);
    if (keys === null) return;
    const pressed = (event: KeyboardEvent) => {
      if (!isPressed(keys, event)) return;
      event.preventDefault();
      send({ _tag: isOpen ? 'Closed' : 'Opened' });
    };
    addEventListener('keydown', pressed);
    return () => removeEventListener('keydown', pressed);
  }, [shortcut, isOpen, send]);

  useLayoutEffect(() => {
    const at = frame.current;
    if (at === null) return;
    at.showPopover?.();
    const release = bindPersistentLayer(at);
    const letGo = keepOnTop(at);
    return () => {
      letGo();
      release();
    };
  }, []);

  const was = useRef(shown);
  useLayoutEffect(() => {
    if (was.current === shown) return;
    was.current = shown;
    if (shown) sheet.current?.focus({ preventScroll: true });
    else if (hasFocus(sheet.current)) sheet.current?.blur();
  }, [shown]);

  return (
    <div
      ref={frame}
      popover="manual"
      data-outside-app={model.isOutsideApp ? '' : undefined}
      className="pointer-events-none fixed inset-0 m-0 size-auto max-h-none max-w-none overflow-visible border-0 bg-transparent p-0 text-foreground"
    >
      <div
        aria-hidden
        data-slot="flows-dim"
        onClick={() => send({ _tag: 'Closed' })}
        className={cn(
          'absolute inset-0 bg-black/50 transition-opacity duration-200 ease-out',
          shown ? 'pointer-events-auto' : 'opacity-0',
        )}
      />
      <div
        className={large ? ROOM_CLASS : 'pointer-events-none absolute inset-0'}
      >
        <motion.div
          ref={sheet}
          role="region"
          aria-label="Flows"
          tabIndex={-1}
          inert={!shown}
          data-slot="devtools-overlay"
          data-away={shown ? undefined : ''}
          style={{ y, ...(large && cardAt(model.button)) }}
          onKeyDown={(event) => {
            if (event.key !== 'Escape' || event.defaultPrevented) return;
            event.preventDefault();
            send({ _tag: 'Closed' });
          }}
          className={cn(
            'pointer-events-auto absolute flex flex-col overflow-hidden border border-border bg-popover text-popover-foreground shadow-popup outline-none data-away:pointer-events-none data-away:invisible data-away:**:transition-none',
            large
              ? 'rounded-sheet'
              : 'inset-x-0 bottom-0 h-[85dvh] rounded-t-[2rem] border-b-0 pt-2.5',
          )}
        >
          <PutAway
            isOn={!large}
            isShown={shown}
            sheet={sheet}
            y={y}
            onAway={() => send({ _tag: 'Closed' })}
            className="flex min-h-0 flex-1 flex-col"
          >
            {!large && (
              <span
                aria-hidden
                className="mx-auto h-1 w-9 shrink-0 rounded-full bg-muted-foreground/40"
              />
            )}
            <div className="relative flex min-h-0 flex-1 flex-col [--close-room:3.25rem]">
              {flows}
              <div className="absolute top-0 right-3 flex h-20 items-center">
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Hide the flows"
                  className="text-muted-foreground"
                  onClick={() => send({ _tag: 'Closed' })}
                >
                  <XIcon aria-hidden />
                </Button>
              </div>
            </div>
          </PutAway>
        </motion.div>
      </div>
      {isStrip && (
        <>
          <div aria-hidden className="absolute inset-0 overflow-hidden">
            <div
              ref={hole}
              data-slot="states-lit"
              className="absolute top-0 left-0 rounded-sheet opacity-0 shadow-[0_0_0_200vmax_rgb(0_0_0/0.5)] transition-opacity duration-200 ease-out"
            />
          </div>
          <div className={ROOM_CLASS}>
            <div
              ref={bar}
              role="region"
              aria-label="States"
              data-slot="states-strip"
              onMouseDown={(event) => event.preventDefault()}
              onKeyDown={(event) => {
                if (event.key !== 'Escape' || event.defaultPrevented) return;
                event.preventDefault();
                send({ _tag: 'Closed' });
              }}
              className={cn(
                'pointer-events-auto absolute inset-x-0 mx-auto max-w-[26rem] rounded-sheet border border-border bg-popover text-popover-foreground shadow-popup [--close-room:2.5rem]',
                side === 'top' ? 'top-0' : 'bottom-0',
              )}
            >
              {strip}
              <Button
                variant="ghost"
                size="icon"
                aria-label="Hide the states"
                className="absolute top-1 right-1 text-muted-foreground"
                onClick={() => send({ _tag: 'Closed' })}
              >
                <XIcon aria-hidden />
              </Button>
            </div>
          </div>
        </>
      )}
      {!shown && (
        <FloatingButton
          mark={model.mark}
          place={model.button}
          shortcut={shortcut}
          isHiding={isOpen}
          onPress={() => send({ _tag: isOpen ? 'Closed' : 'Opened' })}
          onMove={(to) => send({ _tag: 'Moved', to })}
        />
      )}
    </div>
  );
}
