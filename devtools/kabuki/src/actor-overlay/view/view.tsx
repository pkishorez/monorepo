import { bindPersistentLayer } from '@ui-sdk/core';
import { Minimize2Icon, XIcon } from 'lucide-react';
import { AnimatePresence, motion, useMotionValue } from 'motion/react';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Button } from '@kestack/web-platform/ui/components/button';
import { cn, useLarge } from '@kestack/web-platform/ui/foundations';
import type { OverlayShape } from '../shape.ts';
import { cardAt, isPressed, shortcutKeys } from '../shared/index.ts';
import { FloatingButton, ROOM_CLASS } from './button.tsx';
import { keepOnTop } from './keep-on-top.ts';
import { PutAway } from './put-away.tsx';
import { Small } from './small.tsx';
import { useOppositeTheme } from './theme.ts';
import { useKeysLocked } from './use-keys-locked.ts';

type BodyProps = ViewPropsOf<typeof OverlayShape> & {
  readonly flows: ReactNode;
  readonly small: ReactNode;
};

const hasFocus = (element: HTMLElement | null) =>
  element?.contains(document.activeElement) === true;

export function Body(props: BodyProps) {
  const [target, setTarget] = useState<HTMLElement | null>(null);
  useLayoutEffect(() => setTarget(document.body), []);
  return target === null ? null : createPortal(<Frame {...props} />, target);
}

function Frame({ model, state, send, flows, small }: BodyProps) {
  const large = useLarge();
  const frame = useRef<HTMLDivElement>(null);
  const sheet = useRef<HTMLDivElement>(null);
  const theme = useOppositeTheme();
  const shown = state._tag === 'Open';
  const isSmall = state._tag === 'Small';
  const isPlaying = model.mark._tag === 'Playing';
  const isLocked = model.mark._tag === 'Playing' && model.mark.isLocked;
  const y = useMotionValue(0);
  const { shortcut } = model;

  useEffect(() => {
    const keys = shortcutKeys(shortcut);
    if (keys === null) return;
    const pressed = (event: KeyboardEvent) => {
      if (!isPressed(keys, event)) return;
      event.preventDefault();
      send({ _tag: 'Pressed' });
    };
    addEventListener('keydown', pressed);
    return () => removeEventListener('keydown', pressed);
  }, [shortcut, send]);

  useKeysLocked(isLocked, frame, shortcut);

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
      data-ui-theme={theme}
      data-outside-app={model.isOutsideApp ? '' : undefined}
      className="pointer-events-none fixed inset-0 m-0 size-auto max-h-none max-w-none overflow-visible border-0 bg-transparent p-0 text-foreground"
    >
      <div
        aria-hidden
        data-slot="flows-dim"
        onClick={() => send({ _tag: shown ? 'Closed' : 'Shrunk' })}
        className={cn(
          'absolute inset-0 touch-none bg-black/50 transition-opacity duration-200 ease-out',
          (shown || isLocked) && 'pointer-events-auto',
          !shown && 'opacity-0',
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
                  aria-label={
                    isPlaying ? 'Show the small player' : 'Hide the flows'
                  }
                  className="text-muted-foreground"
                  onClick={() => send({ _tag: 'Closed' })}
                >
                  {isPlaying ? (
                    <Minimize2Icon aria-hidden />
                  ) : (
                    <XIcon aria-hidden />
                  )}
                </Button>
              </div>
            </div>
          </PutAway>
        </motion.div>
      </div>
      {!shown && (
        <FloatingButton
          mark={model.mark}
          place={model.button}
          shortcut={shortcut}
          isSmall={isSmall}
          beside={(at) => (
            <AnimatePresence>
              {isSmall && (
                <Small
                  key="small"
                  place={at}
                  onExpand={() => send({ _tag: 'Opened' })}
                >
                  {small}
                </Small>
              )}
            </AnimatePresence>
          )}
          onPress={() => send({ _tag: 'Pressed' })}
          onMove={(to) => send({ _tag: 'Moved', to })}
        />
      )}
    </div>
  );
}
