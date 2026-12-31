import { useEffect, useRef } from 'react';
import { AnimatePresence, motion, type MotionValue } from 'motion/react';
import { Button } from '@kestack/web-platform/ui/components/button';
import { Slider } from '@kestack/web-platform/ui/components/slider';
import type { Chapter, Film, Line } from './film.ts';
import { spoken } from './spoken.ts';
import { useFilm } from './use-film.ts';

const LONG = 125;

const inWords = (time: number) => {
  const [minutes, seconds] = [Math.floor(time / 60), Math.floor(time % 60)];
  return `${minutes} min ${seconds} s`;
};

function Caption({ line }: { readonly line: Line }) {
  const isLong = line.text.length > LONG;
  return (
    <div className="grid h-24 shrink-0 place-items-center px-5 text-center md:px-8">
      <AnimatePresence mode="wait" initial={false}>
        <motion.p
          key={line.id}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16, ease: 'easeInOut' }}
          className={`max-w-[54ch] text-balance md:text-lede ${isLong ? 'text-caption' : 'text-control'} ${line.who === 'asks' ? 'font-medium text-muted-foreground' : 'font-semibold'}`}
        >
          {spoken(line.text).map(({ text, isTerm }) =>
            isTerm ? (
              <strong key={text} className="font-bold text-(--code-key)">
                {text}
              </strong>
            ) : (
              text
            ),
          )}
        </motion.p>
      </AnimatePresence>
    </div>
  );
}

function Chapters({
  chapters,
  current,
  onGo,
}: {
  readonly chapters: readonly Chapter[];
  readonly current: number;
  readonly onGo: (time: number) => void;
}) {
  const row = useRef<HTMLOListElement>(null);
  useEffect(() => {
    const list = row.current;
    const chosen = list?.children[current];
    if (!list || !(chosen instanceof HTMLElement)) return;
    list.scrollTo({
      left: chosen.offsetLeft - (list.clientWidth - chosen.offsetWidth) / 2,
      behavior: 'smooth',
    });
  }, [current]);
  return (
    <nav aria-label="Chapters" className="pt-1">
      <ol
        ref={row}
        className="relative mx-auto flex w-fit max-w-full gap-1 overflow-x-auto px-5 [scrollbar-width:none]"
      >
        {chapters.map(({ name, at }, i) => (
          <li key={name} className="shrink-0">
            <Button
              variant={i === current ? 'secondary' : 'quiet'}
              size="sm"
              aria-current={i === current ? 'step' : undefined}
              onClick={() => onGo(at)}
            >
              {name}
            </Button>
          </li>
        ))}
      </ol>
    </nav>
  );
}

export function Player({
  film,
  about,
  night,
}: {
  readonly film: Film;
  readonly about: string;
  readonly night: MotionValue<number>;
}) {
  const { lines, chapters, seconds: whole } = film.script;
  const player = useFilm(film, night);
  const line = lines[player.line];
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {line && <Caption line={line} />}
      <div
        ref={player.room}
        className="relative grid min-h-80 flex-1 place-items-center overflow-hidden"
      >
        <div
          ref={player.stage}
          role="img"
          aria-label={about}
          className="absolute isolate"
        />
      </div>
      <audio ref={player.voice} src={film.voice} preload="auto" />
      <div className="mx-auto flex w-full max-w-lg shrink-0 items-center gap-3 px-5 pt-3">
        <Button labels={['Play', 'Pause']} onClick={player.toggle}>
          {player.isPlaying ? 'Pause' : 'Play'}
        </Button>
        <Slider
          className="min-w-0 flex-1"
          label="Time in the film"
          value={player.seconds}
          max={Math.floor(whole)}
          says={inWords}
          marks={chapters.slice(1).map(({ at }) => at)}
          onValueChange={player.seek}
        />
      </div>
      <Chapters
        chapters={chapters}
        current={player.chapter}
        onGo={player.seek}
      />
    </div>
  );
}
