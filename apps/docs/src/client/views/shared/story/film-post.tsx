import { useEffect, useRef } from 'react';
import { playClips } from './clips.ts';
import type { Line } from './film.ts';
import { wordsIn } from './phrases.ts';
import { useRoom } from './room.tsx';
import type { Lesson } from './telling.ts';

function Said({ line }: { readonly line: Line }) {
  const words = wordsIn(line);
  return words.map(({ text, isKey, at }, i) => (
    <span key={`${at}${text}`} className={isKey ? 'font-semibold' : undefined}>
      {text}
      {i < words.length - 1 && ' '}
    </span>
  ));
}

export function FilmPost({ lesson }: { readonly lesson: Lesson }) {
  const { night } = useRoom();
  const steps = lesson.script.lines.filter(({ step }) => step);
  const post = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!post.current) return;
    return playClips({
      lesson,
      stages: [...post.current.querySelectorAll<HTMLElement>('[data-clip]')],
      night,
      isStill: matchMedia('(prefers-reduced-motion: reduce)').matches,
    });
  }, [lesson, night]);

  return (
    <div ref={post} className="flex flex-col gap-10 pb-4 @3xl/page:gap-12">
      {lesson.script.lines.map((line) => (
        <section
          key={line.id}
          className="grid items-center gap-4 @3xl/page:grid-cols-2 @3xl/page:gap-12"
        >
          <div className="flex max-w-prose flex-col gap-2">
            {line.step && (
              <h2 className="flex items-baseline gap-2.5 text-lede font-semibold text-balance">
                <span className="text-muted-foreground tabular-nums">
                  {steps.indexOf(line) + 1}
                </span>
                {line.step}
              </h2>
            )}
            <p className="text-lede font-normal text-pretty">
              <Said line={line} />
            </p>
          </div>
          <div
            aria-hidden
            className="pointer-events-none aspect-[4/3] overflow-hidden rounded-surface bg-(--stage) select-none"
          >
            <div data-clip className="relative isolate size-full" />
          </div>
        </section>
      ))}
    </div>
  );
}
