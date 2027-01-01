import { bindPersistentLayer } from '@ui-sdk/core';
import { motion, useMotionValue } from 'motion/react';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { cn, useLarge } from '@kestack/web-platform/ui/foundations';
import type { OverlayShape } from '../shape.ts';
import { besideButton, isPressed, shortcutKeys } from '../shared/index.ts';
import { FloatingButton, ROOM_CLASS } from './button.tsx';
import { keepOnTop } from './keep-on-top.ts';
import { PutAway } from './put-away.tsx';

type BodyProps = ViewPropsOf<typeof OverlayShape> & {
  readonly flows: ReactNode;
};

const hasFocus = (element: HTMLElement | null) =>
  element?.contains(document.activeElement) === true;

export function Body(props: BodyProps) {
  const [target, setTarget] = useState<HTMLElement | null>(null);
  useLayoutEffect(() => setTarget(document.body), []);
  return target === null ? null : createPortal(<Frame {...props} />, target);
}

function Frame({ model, state, send, flows }: BodyProps) {
  const large = useLarge();
  const frame = useRef<HTMLDivElement>(null);
  const sheet = useRef<HTMLDivElement>(null);
  const shown = state._tag === 'Open';
  const y = useMotionValue(0);
  const { shortcut } = model;

  useEffect(() => {
    const keys = shortcutKeys(shortcut);
    if (keys === null) return;
    const pressed = (event: KeyboardEvent) => {
      if (!isPressed(keys, event)) return;
      event.preventDefault();
      send({ _tag: shown ? 'Closed' : 'Opened' });
    };
    addEventListener('keydown', pressed);
    return () => removeEventListener('keydown', pressed);
  }, [shortcut, shown, send]);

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
      <div className={ROOM_CLASS}>
        <motion.div
          ref={sheet}
          role="region"
          aria-label="Flows"
          tabIndex={-1}
          inert={!shown}
          data-slot="devtools-overlay"
          data-away={shown ? undefined : ''}
          style={{ y, ...besideButton(model.button) }}
          onKeyDown={(event) => {
            if (event.key !== 'Escape' || event.defaultPrevented) return;
            event.preventDefault();
            send({ _tag: 'Closed' });
          }}
          className="pointer-events-auto absolute flex flex-col overflow-hidden rounded-card border border-border bg-popover text-popover-foreground shadow-popup outline-none [--card-width:100%] data-away:pointer-events-none data-away:invisible data-away:**:transition-none md:[--card-width:24rem]"
        >
          <PutAway
            isOn={!large}
            isShown={shown}
            sheet={sheet}
            y={y}
            onAway={() => send({ _tag: 'Closed' })}
            className="relative flex min-h-0 flex-1 flex-col rounded-[inherit]"
          >
            {!large && (
              <span
                aria-hidden
                className="mx-auto mt-2 h-1 w-9 shrink-0 rounded-full bg-foreground/15"
              />
            )}
            {flows}
          </PutAway>
        </motion.div>
      </div>
      <FloatingButton
        isOpen={shown}
        mark={model.mark}
        place={model.button}
        shortcut={shortcut}
        onPress={() => send({ _tag: shown ? 'Closed' : 'Opened' })}
        onMove={(to) => send({ _tag: 'Moved', to })}
      />
    </div>
  );
}
