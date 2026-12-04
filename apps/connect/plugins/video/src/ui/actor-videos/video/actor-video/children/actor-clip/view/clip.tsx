import { type ReactNode, useEffect, useRef, useState } from 'react';
import type { Range } from '@kestack/connect-plugin-video/api';
import { isInside } from '../logic/shared/index.ts';

const percent = (seconds: number, duration: number) =>
  `${Math.min(100, Math.max(0, (seconds / duration) * 100))}%`;

export function ClipFrame({
  track,
  note,
  children,
}: {
  readonly track?: ReactNode;
  readonly note?: string | null;
  readonly children: ReactNode;
}) {
  return (
    <div data-zone-gesture="disabled" className="flex flex-col gap-2">
      <div className="relative flex aspect-video w-full items-center justify-center overflow-hidden rounded-lg bg-muted">
        {children}
      </div>
      <div
        aria-hidden
        className="relative h-1 overflow-hidden rounded-full bg-muted"
      >
        {track}
      </div>
      <p className="min-h-[1lh] text-caption text-pretty text-muted-foreground">
        {note}
      </p>
    </div>
  );
}

export function ClipPlayer({
  src,
  label,
  removed,
  note,
}: {
  readonly src: string;
  readonly label: string;
  readonly removed: ReadonlyArray<Range>;
  readonly note: string | null;
}) {
  const video = useRef<HTMLVideoElement>(null);
  const head = useRef<HTMLDivElement>(null);
  const gone = useRef<HTMLSpanElement>(null);
  const [duration, setDuration] = useState<number | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const element = video.current;
    if (element === null) return;
    let frame = 0;
    const read = () => {
      const time = element.currentTime;
      const total = element.duration;
      if (head.current !== null && Number.isFinite(total) && total > 0)
        head.current.style.transform = `translateX(${(Math.min(1, time / total) * 100).toFixed(3)}%)`;
      if (gone.current !== null)
        gone.current.dataset.shown = String(isInside(removed, time));
    };
    const loop = () => {
      read();
      frame = element.paused ? 0 : requestAnimationFrame(loop);
    };
    const playing = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(loop);
    };
    const events = ['timeupdate', 'seeked', 'pause', 'ended'] as const;
    for (const name of events) element.addEventListener(name, read);
    element.addEventListener('play', playing);
    element.currentTime = 0;
    element.play().catch(() => {});
    return () => {
      cancelAnimationFrame(frame);
      for (const name of events) element.removeEventListener(name, read);
      element.removeEventListener('play', playing);
    };
  }, [removed]);

  if (failed)
    return (
      <ClipFrame note={note}>
        <p
          role="status"
          className="px-6 text-center text-caption text-balance text-muted-foreground"
        >
          The clip didn’t load, so it can’t play.
        </p>
      </ClipFrame>
    );

  const marks =
    duration !== null && Number.isFinite(duration) && duration > 0
      ? removed.map((part, index) => (
          <div
            key={`${part.start}-${part.end}`}
            className={
              index > 0
                ? 'absolute inset-y-0 border-l-2 border-background bg-muted-foreground'
                : 'absolute inset-y-0 bg-muted-foreground'
            }
            style={{
              left: percent(part.start, duration),
              width: percent(part.end - part.start, duration),
            }}
          />
        ))
      : null;

  return (
    <ClipFrame
      note={note}
      track={
        <>
          {marks}
          <div
            ref={head}
            className="pointer-events-none absolute inset-0 will-change-transform"
          >
            <div className="absolute inset-y-0 left-0 w-0.5 -translate-x-1/2 bg-foreground" />
          </div>
        </>
      }
    >
      <video
        ref={video}
        src={src}
        aria-label={label}
        controls
        playsInline
        preload="auto"
        onLoadedMetadata={({ currentTarget }) =>
          setDuration(currentTarget.duration)
        }
        onError={() => setFailed(true)}
        className="absolute inset-0 block size-full bg-black"
      />
      <span
        ref={gone}
        aria-hidden
        data-shown="false"
        className="pointer-events-none absolute top-2 left-2 rounded-md bg-black/75 px-2 py-1 text-caption font-medium text-white opacity-0 transition-opacity duration-150 ease-out data-[shown=true]:opacity-100 motion-reduce:transition-none"
      >
        Removed
      </span>
    </ClipFrame>
  );
}
