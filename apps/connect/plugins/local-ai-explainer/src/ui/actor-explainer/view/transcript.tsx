import { type RefObject, useEffect, useMemo, useState } from 'react';
import { time, cuesOf, type Word } from '../logic/shared/index.ts';

const spokenAt = (words: readonly Word[], now: number) => {
  let lo = 0,
    hi = words.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (words[mid]![0] <= now) lo = mid + 1;
    else hi = mid;
  }
  return lo - 1;
};

export function Transcript({
  words,
  video,
  src,
  seek,
}: {
  readonly words: readonly Word[];
  readonly video: RefObject<HTMLVideoElement | null>;
  readonly src: string;
  readonly seek: (time: number) => void;
}) {
  const [active, setActive] = useState(-1);
  useEffect(() => {
    const v = video.current;
    if (!v || !words.length) return;
    let frame = 0;
    const update = () => setActive(spokenAt(words, v.currentTime));
    const animate = () => {
      update();
      if (!v.paused && !v.ended) frame = requestAnimationFrame(animate);
    };
    const start = () => {
      cancelAnimationFrame(frame);
      animate();
    };
    v.addEventListener('playing', start);
    v.addEventListener('timeupdate', update);
    v.addEventListener('seeked', update);
    start();
    return () => {
      cancelAnimationFrame(frame);
      v.removeEventListener('playing', start);
      v.removeEventListener('timeupdate', update);
      v.removeEventListener('seeked', update);
    };
  }, [video, src, words]);
  const lines = useMemo(() => cuesOf(words), [words]);
  const current = lines.findLastIndex((line) => line.index <= active);
  return (
    <section aria-label="Timed transcript" className="flex flex-col">
      {lines.map((line, n) => (
        <button
          key={line.index}
          type="button"
          aria-current={current === n ? 'true' : undefined}
          className="grid min-h-11 w-full cursor-pointer touch-manipulation grid-cols-[3rem_minmax(0,1fr)] items-baseline rounded-control px-2 py-2.5 text-left text-muted-foreground transition-colors duration-150 ease-out [-webkit-tap-highlight-color:transparent] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring aria-current:bg-foreground/5 pointer-fine:hover:bg-foreground/5 motion-reduce:transition-none"
          onClick={(e) => {
            const hit =
              e.target instanceof HTMLElement
                ? e.target.dataset['word']
                : undefined;
            seek(
              hit === undefined
                ? line.start
                : (words[Number(hit)]?.[0] ?? line.start),
            );
          }}
        >
          <span className="text-caption tabular-nums">{time(line.start)}</span>
          <span className="text-body text-pretty wrap-anywhere">
            {line.words.map(([, word], k) => (
              <span
                key={k}
                data-word={line.index + k}
                className={
                  current === n && line.index + k <= active
                    ? 'text-foreground'
                    : undefined
                }
              >
                {word}
                {k < line.words.length - 1 ? ' ' : ''}
              </span>
            ))}
          </span>
        </button>
      ))}
    </section>
  );
}
