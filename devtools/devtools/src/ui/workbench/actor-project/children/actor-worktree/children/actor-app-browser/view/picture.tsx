import { useEffect, useRef } from 'react';
import type { KeyboardEvent, MouseEvent } from 'react';
import type { BrowserAct } from '../../../../../../replica/index.js';

const BUTTONS = ['left', 'middle', 'right'] as const;

const PASSED_WITH_COMMAND = new Set(['a', 'z']);

const LINE = 16;

interface Size {
  readonly width: number;
  readonly height: number;
}

const placeOn = (
  element: HTMLElement,
  size: Size,
  { clientX, clientY }: Pick<MouseEvent, 'clientX' | 'clientY'>,
) => {
  const { left, top, width, height } = element.getBoundingClientRect();
  const within = (share: number, length: number) =>
    Math.round(Math.min(Math.max(share, 0), 1) * (length - 1));
  return {
    x: within((clientX - left) / width, size.width),
    y: within((clientY - top) / height, size.height),
  };
};

export function Picture({
  title,
  size,
  picture,
  onAct,
}: {
  readonly title: string;
  readonly size: Size;
  readonly picture: string;
  readonly onAct: (act: BrowserAct) => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const image = useRef<HTMLImageElement>(null);
  const act = useRef(onAct);
  useEffect(() => {
    act.current = onAct;
  });

  useEffect(() => {
    const shown = image.current;
    if (shown === null) return;
    shown.src = picture;
    return () => shown.removeAttribute('src');
  }, [picture]);

  useEffect(() => {
    const element = box.current;
    if (element === null) return;
    const scroll = (event: WheelEvent) => {
      if (document.activeElement !== element || event.ctrlKey) return;
      event.preventDefault();
      const by = event.deltaMode === 0 ? 1 : LINE;
      act.current({
        _tag: 'Scrolled',
        x: event.deltaX * by,
        y: event.deltaY * by,
      });
    };
    element.addEventListener('wheel', scroll, { passive: false });
    return () => element.removeEventListener('wheel', scroll);
  }, []);

  const press = (event: MouseEvent<HTMLDivElement>) => {
    const { button: pressed, detail, currentTarget } = event;
    const button = BUTTONS[pressed];
    if (button === undefined) return;
    event.preventDefault();
    currentTarget.focus({ preventScroll: true });
    const clicks = Math.max(detail, 1);
    onAct({
      _tag: 'Pressed',
      ...placeOn(currentTarget, size, event),
      button,
      clicks,
    });
    const release = (up: globalThis.MouseEvent) => {
      if (up.button !== pressed) return;
      removeEventListener('mouseup', release, true);
      act.current({
        _tag: 'Released',
        ...placeOn(currentTarget, size, up),
        button,
        clicks,
      });
    };
    addEventListener('mouseup', release, true);
  };

  const type = (event: KeyboardEvent) => {
    const { key, nativeEvent, metaKey, shiftKey } = event;
    if (nativeEvent.isComposing || (key === 'Tab' && shiftKey)) return;
    if (metaKey) {
      if (!PASSED_WITH_COMMAND.has(key)) return;
      event.preventDefault();
      onAct({ _tag: 'KeyPressed', key: 'Meta' });
      onAct({ _tag: 'KeyPressed', key });
      onAct({ _tag: 'KeyReleased', key });
      onAct({ _tag: 'KeyReleased', key: 'Meta' });
      return;
    }
    if (event.ctrlKey && key === 'v') return;
    event.preventDefault();
    event.stopPropagation();
    onAct({ _tag: 'KeyPressed', key });
  };

  return (
    <div
      ref={box}
      role="application"
      tabIndex={0}
      aria-label={`The page in ${title}. Click it to use it, Shift+Tab leaves it.`}
      style={{
        aspectRatio: `${size.width} / ${size.height}`,
        maxWidth: size.width,
      }}
      className="relative mx-auto w-full cursor-default overflow-hidden rounded-surface bg-muted ring-1 ring-foreground/10 outline-none select-none focus:ring-2 focus:ring-ring"
      onMouseDown={press}
      onMouseMove={(event) => {
        if (document.activeElement === event.currentTarget)
          onAct({
            _tag: 'Moved',
            ...placeOn(event.currentTarget, size, event),
          });
      }}
      onContextMenu={(event) => event.preventDefault()}
      onKeyDown={type}
      onKeyUp={({ key, metaKey }) => {
        if (!metaKey && key !== 'Meta') onAct({ _tag: 'KeyReleased', key });
      }}
      onPaste={(event) => {
        event.preventDefault();
        const text = event.clipboardData.getData('text/plain');
        if (text !== '') onAct({ _tag: 'TextPasted', text });
      }}
      onBlur={() => onAct({ _tag: 'Left' })}
    >
      <img
        ref={image}
        alt={`What ${title} shows now`}
        draggable={false}
        className="pointer-events-none size-full"
      />
    </div>
  );
}
