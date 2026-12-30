import { bindPersistentLayer } from '@ui-sdk/core';
import { XIcon } from 'lucide-react';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Button } from '@kestack/web-platform/ui/components/button';
import { cn, useLarge } from '@kestack/web-platform/ui/foundations';
import type { OverlayShape } from '../shape.ts';
import {
  besideButton,
  isPressed,
  shortcutKeys,
  widthWithin,
} from '../shared/index.ts';
import { FloatingButton, ROOM_CLASS } from './button.tsx';
import { Edge } from './edge.tsx';

type BodyProps = ViewPropsOf<typeof OverlayShape> & {
  readonly isCard: boolean;
  readonly link: ReactNode;
  readonly inspector: ReactNode;
};

const hasFocus = (element: HTMLElement | null) =>
  element?.contains(document.activeElement) === true;

const raiseOver = (frame: HTMLElement, { target }: Event) => {
  if (!(target instanceof Node) || frame.contains(target)) return;
  const focused = document.activeElement;
  frame.hidePopover();
  frame.showPopover();
  if (focused instanceof HTMLElement && frame.contains(focused))
    focused.focus({ preventScroll: true });
};

export function Body(props: BodyProps) {
  const [target, setTarget] = useState<HTMLElement | null>(null);
  useLayoutEffect(() => setTarget(document.body), []);
  return target === null ? null : createPortal(<Frame {...props} />, target);
}

function Frame({ model, state, send, isCard, link, inspector }: BodyProps) {
  const large = useLarge();
  const frame = useRef<HTMLDivElement>(null);
  const sheet = useRef<HTMLDivElement>(null);
  const shown = large ? state._tag !== 'Closed' : state._tag === 'Open';
  const [width, setWidth] = useState(model.width);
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

  useLayoutEffect(() => setWidth(model.width), [model.width]);

  useLayoutEffect(() => {
    const at = frame.current;
    if (at === null) return;
    at.showPopover?.();
    const release = bindPersistentLayer(at);
    const raise = (event: Event) => {
      if ((event as ToggleEvent).newState === 'open') raiseOver(at, event);
    };
    document.addEventListener('toggle', raise, true);
    return () => {
      document.removeEventListener('toggle', raise, true);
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

  useLayoutEffect(() => {
    if (!large || !shown || isCard) return;
    const page = document.body.style;
    const before = page.paddingRight;
    page.paddingRight = `${width}px`;
    return () => {
      page.paddingRight = before;
    };
  }, [large, shown, width, isCard]);

  return (
    <div
      ref={frame}
      popover="manual"
      data-outside-app=""
      className="pointer-events-none fixed inset-0 m-0 size-auto max-h-none max-w-none overflow-visible border-0 bg-transparent p-0 text-foreground"
    >
      <div
        className={isCard ? ROOM_CLASS : 'pointer-events-none absolute inset-0'}
      >
        <div
          ref={sheet}
          role="region"
          aria-label="DevTools"
          tabIndex={-1}
          inert={!shown}
          data-slot="devtools-overlay"
          data-away={shown ? undefined : ''}
          style={
            isCard ? besideButton(model.button) : large ? { width } : undefined
          }
          onKeyDown={(event) => {
            if (event.key !== 'Escape' || event.defaultPrevented) return;
            if (sheet.current?.querySelector('[data-slot=stack-over]')) return;
            event.preventDefault();
            send({ _tag: 'Closed' });
          }}
          className={cn(
            'pointer-events-auto absolute flex flex-col bg-popover text-popover-foreground outline-none data-away:pointer-events-none data-away:invisible data-away:**:transition-none',
            isCard
              ? 'overflow-hidden rounded-card border border-border shadow-popup'
              : large
                ? 'inset-y-0 right-0 border-l border-border'
                : 'inset-x-0 top-0 h-dvh pt-(--safe-top,env(safe-area-inset-top))',
          )}
        >
          {large && !isCard && (
            <Edge
              width={width}
              onResize={(next) => setWidth(widthWithin(next, innerWidth))}
              onResized={(next) =>
                send({ _tag: 'Resized', width: widthWithin(next, innerWidth) })
              }
            />
          )}
          {!isCard && (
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
          )}
          <div
            className={cn(
              'relative flex min-h-0 flex-1 flex-col',
              !isCard && 'pb-(--safe-bottom,env(safe-area-inset-bottom))',
            )}
          >
            {inspector}
          </div>
        </div>
      </div>
      {(isCard || !shown) && (
        <FloatingButton
          isOpen={shown}
          mark={model.mark}
          place={model.button}
          shortcut={shortcut}
          onPress={() => send({ _tag: shown ? 'Closed' : 'Opened' })}
          onMove={(to) => send({ _tag: 'Moved', to })}
        />
      )}
    </div>
  );
}
