import { useRef } from 'react';
import type { PointerEvent } from 'react';

export function Mover({
  className,
  onMove,
  children,
}: {
  readonly className: string;
  readonly onMove: (x: number, y: number) => void;
  readonly children?: React.ReactNode;
}) {
  const start = useRef<{
    readonly pointer: { x: number; y: number };
    readonly window: { x: number; y: number };
  } | null>(null);

  const grab = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    start.current = {
      pointer: { x: event.screenX, y: event.screenY },
      window: { x: window.screenX, y: window.screenY },
    };
  };
  const move = (event: PointerEvent<HTMLDivElement>) => {
    const from = start.current;
    if (from === null) return;
    onMove(
      from.window.x + event.screenX - from.pointer.x,
      from.window.y + event.screenY - from.pointer.y,
    );
  };
  const release = () => {
    start.current = null;
  };

  return (
    <div
      className={className}
      onPointerDown={grab}
      onPointerMove={move}
      onPointerUp={release}
      onPointerCancel={release}
    >
      {children}
    </div>
  );
}
