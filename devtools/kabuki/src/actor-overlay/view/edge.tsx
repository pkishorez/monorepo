import { useRef } from 'react';
import { NARROWEST } from '../shared/index.ts';

const STEP = 16;

export function Edge({
  width,
  onResize,
  onResized,
}: {
  readonly width: number;
  readonly onResize: (width: number) => void;
  readonly onResized: (width: number) => void;
}) {
  const from = useRef<{ x: number; width: number } | null>(null);
  const widthAt = (x: number) =>
    from.current === null ? width : from.current.width + from.current.x - x;
  return (
    <div
      role="separator"
      aria-orientation="vertical"
      aria-label="Resize DevTools"
      aria-valuenow={width}
      aria-valuemin={NARROWEST}
      tabIndex={0}
      onKeyDown={(event) => {
        const step =
          event.key === 'ArrowLeft'
            ? STEP
            : event.key === 'ArrowRight'
              ? -STEP
              : 0;
        if (step === 0) return;
        event.preventDefault();
        onResized(width + step);
      }}
      onPointerDown={(event) => {
        if (event.pointerType !== 'mouse' || event.button !== 0) return;
        event.preventDefault();
        event.currentTarget.setPointerCapture(event.pointerId);
        from.current = { x: event.clientX, width };
      }}
      onPointerMove={(event) => {
        if (from.current !== null) onResize(widthAt(event.clientX));
      }}
      onPointerUp={(event) => {
        if (from.current === null) return;
        onResized(widthAt(event.clientX));
        from.current = null;
      }}
      onLostPointerCapture={() => {
        from.current = null;
      }}
      className="absolute inset-y-0 -left-1 z-10 w-2 cursor-col-resize outline-none after:absolute after:inset-y-0 after:left-1 after:w-px after:transition-colors hover:after:bg-ring focus-visible:after:bg-ring"
    />
  );
}
