import { useEffect, useRef } from 'react';
import { drawFilm } from './draw.ts';
import { planFilm } from './plan.ts';
import { useRoom } from './room.tsx';
import { lastPicture, STILL, type Lesson } from './telling.ts';

export function FilmStill({ lesson }: { readonly lesson: Lesson }) {
  const { night } = useRoom();
  const frame = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const host = frame.current;
    if (!host) return;
    const draw = drawFilm(host, planFilm([lastPicture(lesson)]));
    const show = () => draw(1, host.clientWidth / STILL.width, night.get());
    const fits = new ResizeObserver(show);
    fits.observe(host);
    const stop = night.on('change', show);
    return () => {
      fits.disconnect();
      stop();
    };
  }, [lesson, night]);

  return (
    <div
      ref={frame}
      aria-hidden
      className="pointer-events-none relative isolate aspect-[4/3] overflow-hidden rounded-surface bg-(--stage) select-none"
    />
  );
}
