import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { MouseEvent, PointerEvent, ReactNode, WheelEvent } from 'react';
import { Monitor, X } from 'lucide-react';
import {
  FRAME_SIZES,
  SIZE_MAX,
  SIZE_MIN,
  clampCrop,
  inPoints,
  placed,
} from '../../../logic/shared/index.ts';
import type { Frame, Rect, Size } from '../../../logic/shared/index.ts';
import { Button, Pill, useCapture } from '../../../view/shared/index.ts';

type Handle = 'move' | 'nw' | 'ne' | 'sw' | 'se';

interface Drag {
  readonly handle: Handle;
  readonly x: number;
  readonly y: number;
  readonly scale: number;
  readonly crop: Rect;
}

const SLIDES: Size = { width: 16, height: 9 };
const MARGIN = 40;

function useBounds() {
  const node = useRef<HTMLDivElement>(null);
  const [bounds, setBounds] = useState<Size>({ width: 0, height: 0 });
  useLayoutEffect(() => {
    const element = node.current;
    if (element === null) return;
    const observer = new ResizeObserver(([entry]) => {
      if (entry)
        setBounds({
          width: entry.contentRect.width,
          height: entry.contentRect.height,
        });
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return [node, bounds] as const;
}

const placement = (
  box: Size & { readonly left: number; readonly top: number },
) => ({
  left: box.left,
  top: box.top,
  width: box.width,
  height: box.height,
});

const contain = (outer: Size, inner: Size, margin: number) => {
  const scale = Math.max(
    0.01,
    Math.min(
      (outer.width - margin * 2) / inner.width,
      (outer.height - margin * 2) / inner.height,
    ),
  );
  return {
    scale,
    width: inner.width * scale,
    height: inner.height * scale,
    left: (outer.width - inner.width * scale) / 2,
    top: (outer.height - inner.height * scale) / 2,
  };
};

const dragged = (start: Drag, dx: number, dy: number): Rect => {
  const { x, y, width, height } = start.crop;
  switch (start.handle) {
    case 'move':
      return { x: x + dx, y: y + dy, width, height };
    case 'nw':
      return { x: x + dx, y: y + dy, width: width - dx, height: height - dy };
    case 'ne':
      return { x, y: y + dy, width: width + dx, height: height - dy };
    case 'sw':
      return { x: x + dx, y, width: width - dx, height: height + dy };
    case 'se':
      return { x, y, width: width + dx, height: height + dy };
  }
};

function Mode({
  active,
  title,
  detail,
  onClick,
}: {
  readonly active: boolean;
  readonly title: string;
  readonly detail: string;
  readonly onClick: () => void;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={active}
      onClick={onClick}
      className={`flex flex-1 items-start gap-2.5 rounded-lg px-3 py-2.5 text-left transition-[background-color,box-shadow] duration-150 ease-out ${active ? 'bg-raised shadow-[inset_0_0_0_1.5px_var(--color-spot)]' : 'bg-surface shadow-[inset_0_0_0_1px_var(--color-line)] hover:bg-raised'}`}
    >
      <span
        className={`mt-0.5 grid size-3.5 shrink-0 place-items-center rounded-full shadow-[inset_0_0_0_1.5px_var(--color-line-strong)] ${active ? 'bg-spot shadow-none' : ''}`}
      >
        {active && <span className="size-1.5 rounded-full bg-spot-ink" />}
      </span>
      <span className="flex flex-col gap-0.5">
        <span className="text-[13px] font-medium text-ink">{title}</span>
        <span className="text-[11.5px] leading-snug text-ink-faint">
          {detail}
        </span>
      </span>
    </button>
  );
}

function Choice({
  active,
  onClick,
  children,
}: {
  readonly active: boolean;
  readonly onClick: () => void;
  readonly children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`tabular h-7 rounded-md px-2.5 text-[12px] font-medium whitespace-nowrap transition-colors duration-150 ease-out ${active ? 'bg-raised text-ink shadow-[inset_0_0_0_1px_var(--color-line-strong)]' : 'text-ink-soft hover:bg-surface hover:text-ink'}`}
    >
      {children}
    </button>
  );
}

function Grip({
  handle,
  className,
}: {
  readonly handle: Handle;
  readonly className: string;
}) {
  return (
    <span
      data-handle={handle}
      className={`pointer-events-auto absolute size-3.5 rounded-full bg-spot shadow-[0_0_0_2px_oklch(0_0_0/0.6)] ${className}`}
    />
  );
}

export function Framer({
  id,
  app,
  title,
  open,
  frame,
  live,
  playing,
  onFrame,
  onShow,
  onClose,
}: {
  readonly id: string;
  readonly app: string;
  readonly title: string;
  readonly open: boolean;
  readonly frame: Frame | undefined;
  readonly live: boolean;
  readonly playing: boolean;
  readonly onFrame: (frame: Frame) => void;
  readonly onShow: () => void;
  readonly onClose: () => void;
}) {
  const [pixels, setPixels] = useState<Size | null>(null);
  const [lost, setLost] = useState(false);
  const video = useCapture(
    id,
    (width, height) => setPixels({ width, height }),
    () => setLost(true),
  );
  const [canvas, bounds] = useBounds();
  const gone = !open || lost;
  const at =
    pixels && !gone
      ? placed(inPoints(pixels, window.devicePixelRatio), frame)
      : null;
  const drag = useRef<Drag | null>(null);
  const [dragging, setDragging] = useState(false);
  const mode = frame?.mode ?? 'frame';
  const choose = (next: Partial<Frame>) => onFrame({ mode, ...frame, ...next });

  useEffect(() => {
    const pressed = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', pressed);
    return () => window.removeEventListener('keydown', pressed);
  }, [onClose]);

  const stageBox =
    at && at.mode === 'frame'
      ? contain(bounds, at.stage ?? SLIDES, MARGIN)
      : null;
  const windowBox = at
    ? stageBox
      ? (() => {
          const inner = contain(stageBox, at.window, 0);
          return {
            ...inner,
            left: stageBox.left + inner.left,
            top: stageBox.top + inner.top,
          };
        })()
      : contain(bounds, at.window, MARGIN)
    : null;

  const grab = (event: PointerEvent<HTMLDivElement>) => {
    const handle = (event.target as HTMLElement).dataset['handle'] as
      | Handle
      | undefined;
    if (!at || !windowBox || handle === undefined || event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = {
      handle,
      x: event.clientX,
      y: event.clientY,
      scale: windowBox.scale,
      crop: at.crop,
    };
    setDragging(true);
  };
  const move = (event: PointerEvent<HTMLDivElement>) => {
    const start = drag.current;
    if (start === null || at === null) return;
    const crop = dragged(
      start,
      (event.clientX - start.x) / start.scale,
      (event.clientY - start.y) / start.scale,
    );
    choose({ mode: 'window', crop: clampCrop(at.window, crop) });
  };
  const release = () => {
    drag.current = null;
    setDragging(false);
  };
  const sized = (zoom: number) =>
    choose({
      mode: 'window',
      zoom: Math.min(Math.max(zoom, SIZE_MIN), SIZE_MAX),
    });
  const wheel = (event: WheelEvent<HTMLDivElement>) => {
    if (at === null || at.mode !== 'window') return;
    sized(at.zoom * Math.exp(-event.deltaY / 600));
  };
  const reset = (event: MouseEvent<HTMLDivElement>) => {
    event.preventDefault();
    if (at !== null && at.mode === 'window') sized(1);
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3 px-5 pt-4 pb-4">
      <header className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="flex items-center gap-2 text-[15px] font-semibold text-ink">
            <span className="truncate">{app}</span>
            {live && <Pill tone="live">Live</Pill>}
          </h2>
          <p className="truncate text-[12.5px] text-ink-faint">
            {title || 'Untitled window'}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {playing && !live && (
            <Button
              size="sm"
              variant="primary"
              icon={<Monitor className="size-3.5" />}
              onClick={onShow}
            >
              Show on Stage
            </Button>
          )}
          <Button
            size="sm"
            variant="ghost"
            icon={<X className="size-3.5" />}
            onClick={onClose}
            title="Back to the slides (Esc)"
          >
            Close
          </Button>
        </div>
      </header>

      <div
        role="radiogroup"
        aria-label="How the Stage shows this window"
        className="flex gap-2"
      >
        <Mode
          active={mode === 'frame'}
          title="Fit in a frame"
          detail="The Stage keeps its size. The whole window fits inside."
          onClick={() => choose({ mode: 'frame' })}
        />
        <Mode
          active={mode === 'window'}
          title="Match the window"
          detail="The Stage takes the window’s size. Crop to show only part of it."
          onClick={() => choose({ mode: 'window' })}
        />
      </div>

      <div
        ref={canvas}
        className={`relative min-h-0 flex-1 touch-none overflow-hidden rounded-xl bg-[oklch(0.13_0.004_270)] shadow-[inset_0_0_0_1px_var(--color-line)] select-none ${dragging ? 'cursor-grabbing' : ''}`}
        onPointerDown={grab}
        onPointerMove={move}
        onPointerUp={release}
        onPointerCancel={release}
        onWheel={wheel}
        onContextMenu={reset}
        onDoubleClick={() => {
          if (at !== null && at.mode === 'window') choose({ crop: null });
        }}
      >
        {stageBox && (
          <>
            <div
              className="absolute bg-black shadow-[0_0_0_1.5px_var(--color-spot)]"
              style={placement(stageBox)}
            />
            <span
              className="tabular absolute text-[11.5px] font-medium text-ink-soft"
              style={{ left: stageBox.left, top: stageBox.top - 22 }}
            >
              {at?.stage
                ? `Stage ${at.stage.width} × ${at.stage.height}`
                : 'Stage · same size as the slides'}
            </span>
          </>
        )}
        <video
          ref={video}
          muted
          playsInline
          className="pointer-events-none absolute max-w-none object-fill"
          style={
            windowBox
              ? placement(windowBox)
              : { width: 0, height: 0, opacity: 0 }
          }
        />
        {at && windowBox && at.mode === 'window' && (
          <div
            className="pointer-events-none absolute"
            style={{
              left: windowBox.left + at.crop.x * windowBox.scale,
              top: windowBox.top + at.crop.y * windowBox.scale,
              width: at.crop.width * windowBox.scale,
              height: at.crop.height * windowBox.scale,
            }}
          >
            <div
              data-handle="move"
              className={`pointer-events-auto absolute inset-0 shadow-[0_0_0_1.5px_var(--color-spot),0_0_0_9999px_oklch(0.1_0.004_270/0.7)] ${at.cropped ? 'cursor-move' : ''}`}
            />
            <span className="tabular absolute -top-[22px] left-0 text-[11.5px] font-medium whitespace-nowrap text-ink-soft">
              Stage {at.stage?.width} × {at.stage?.height}
            </span>
            <Grip
              handle="nw"
              className="-top-[7px] -left-[7px] cursor-nwse-resize"
            />
            <Grip
              handle="ne"
              className="-top-[7px] -right-[7px] cursor-nesw-resize"
            />
            <Grip
              handle="sw"
              className="-bottom-[7px] -left-[7px] cursor-nesw-resize"
            />
            <Grip
              handle="se"
              className="-right-[7px] -bottom-[7px] cursor-nwse-resize"
            />
          </div>
        )}
        {at === null && (
          <p className="absolute inset-0 grid place-items-center px-6 text-center text-[13px] text-ink-faint">
            {gone
              ? 'This window isn’t open now. It’s picked up again once it is.'
              : 'Connecting to the window…'}
          </p>
        )}
      </div>

      {mode === 'frame' ? (
        <footer className="flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-[12px] font-medium text-ink-faint">
            Frame
          </span>
          <Choice
            active={frame?.width == null}
            onClick={() => choose({ width: null, height: null })}
          >
            Same as slides
          </Choice>
          {FRAME_SIZES.map((each) => (
            <Choice
              key={each.label}
              active={
                frame?.width === each.width && frame.height === each.height
              }
              onClick={() => choose({ width: each.width, height: each.height })}
            >
              {each.label}
            </Choice>
          ))}
        </footer>
      ) : (
        <footer className="flex flex-wrap items-center gap-3">
          <label className="flex min-w-[240px] flex-1 items-center gap-3 text-[12px] font-medium text-ink-faint">
            Size
            <input
              type="range"
              min={SIZE_MIN}
              max={SIZE_MAX}
              step={0.01}
              disabled={at === null}
              value={at?.zoom ?? 1}
              onChange={(event) => choose({ zoom: Number(event.target.value) })}
              className="flex-1 accent-[var(--color-spot)]"
            />
            <span className="tabular w-11 text-right text-ink">
              {at ? `${Math.round(at.zoom * 100)}%` : '—'}
            </span>
          </label>
          <Button
            size="sm"
            onClick={() => choose({ crop: null })}
            className={at?.cropped ? '' : 'invisible'}
            aria-hidden={!at?.cropped}
            tabIndex={at?.cropped ? 0 : -1}
          >
            Show whole window
          </Button>
        </footer>
      )}
    </div>
  );
}
