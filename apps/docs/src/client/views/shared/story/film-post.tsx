import { useEffect, useRef } from 'react';
import { playClips } from './clips.ts';
import type { Line } from './film.ts';
import { wordsIn } from './phrases.ts';
import { useRoom } from './room.tsx';
import type { Topic } from './telling.ts';

function Said({ line }: { readonly line: Line }) {
  const words = wordsIn(line);
  return words.map(({ text, isKey, at }, i) => (
    <span key={`${at}${text}`} className={isKey ? 'font-semibold' : undefined}>
      {text}
      {i < words.length - 1 && ' '}
    </span>
  ));
}

export function FilmPost({ topic }: { readonly topic: Topic }) {
  const { night } = useRoom();
  const post = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!post.current) return;
    return playClips({
      topic,
      stages: [...post.current.querySelectorAll<HTMLElement>('[data-clip]')],
      night,
      isStill: matchMedia('(prefers-reduced-motion: reduce)').matches,
    });
  }, [topic, night]);

  return (
    <div ref={post} className="flex flex-col gap-10 pb-4 @3xl/page:gap-12">
      {topic.script.lines.map((line) => (
        <section
          key={line.id}
          className="grid items-center gap-4 @3xl/page:grid-cols-2 @3xl/page:gap-12"
        >
          <p className="max-w-prose text-lede font-normal text-pretty">
            <Said line={line} />
          </p>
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
