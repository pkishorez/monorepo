import { useEffect, useId, useState } from 'react';
import { motion } from 'motion/react';
import { ChevronDownIcon, PauseIcon, PlayIcon } from 'lucide-react';
import { Button, Pressable } from '@kestack/web-platform/ui/components/button';
import { OpenMap } from './open-map.tsx';
import { useRoom, useTelling } from './player/index.ts';
import { SmallMap } from './small-map.tsx';
import { Stage } from './stage/index.ts';

const isOnControl = ({ target }: KeyboardEvent) =>
  target instanceof Element && target.closest('button, a, input') !== null;

function Caption() {
  const { story, at, word, hasBegun } = useTelling();
  const line = story[at]?.line;
  return (
    <p className="grid h-28 @2xl/page:h-20 shrink-0 place-items-center px-2 text-center font-loud text-[1.25rem] leading-[1.3] font-bold text-balance @2xl/page:text-[1.5625rem]">
      {hasBegun && line ? (
        <motion.span
          key={line.says}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.5 }}
        >
          {line.words.map((one, i) => (
            <span key={`${i}-${one}`}>
              <span
                className={`whitespace-nowrap transition-colors duration-300 ease-out ${i <= word ? 'text-foreground' : 'text-muted-foreground'}`}
              >
                {one}
              </span>{' '}
            </span>
          ))}
        </motion.span>
      ) : (
        'The whole idea, told in pictures.'
      )}
    </p>
  );
}

export function BigPicture() {
  const { root, player } = useRoom();
  const { story, at, word, isPlaying, hasBegun, isOver, isPicked } =
    useTelling();
  const [isMapOpen, setIsMapOpen] = useState(false);
  const map = useId();
  const now = story[at];
  const name =
    hasBegun && !isOver && now ? now.topic.topic.name : root.topic.name;

  useEffect(() => {
    const press = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsMapOpen(false);
      if (event.key !== ' ' || isOnControl(event)) return;
      event.preventDefault();
      player.toggle();
    };
    addEventListener('keydown', press);
    return () => removeEventListener('keydown', press);
  }, [player]);
  useEffect(() => () => player.pause(), [player]);

  return (
    <div className="mx-auto flex size-full max-w-5xl flex-col px-4 md:px-8 pb-[max(1.25rem,var(--safe-bottom))]">
      <div className="relative z-sticky flex shrink-0">
        <Pressable
          aria-expanded={isMapOpen}
          aria-controls={map}
          aria-label={`${name}. Map of topics`}
          onClick={() => setIsMapOpen(!isMapOpen)}
          className="-ml-2 flex h-12 items-center gap-3 rounded-surface px-2.5 text-left [--press-weight:0.5] hover:bg-foreground/5"
        >
          <SmallMap />
          <span className="text-control font-semibold">{name}</span>
          <ChevronDownIcon
            aria-hidden
            className={`-ml-1 size-4 text-muted-foreground transition-transform duration-250 ease-out ${isMapOpen ? 'rotate-180' : ''}`}
          />
        </Pressable>
      </div>
      <div className="relative -mx-4 md:-mx-8 min-h-0 flex-1">
        <div
          className={`absolute inset-0 transition-[filter,opacity] duration-350 ease-in-out ${isMapOpen ? 'opacity-40 blur-md' : ''}`}
        >
          <Stage
            root={root}
            story={story}
            at={at}
            word={word}
            isPicked={isPicked}
          />
        </div>
        <OpenMap
          id={map}
          isOpen={isMapOpen}
          onClose={() => setIsMapOpen(false)}
        />
      </div>
      <Caption />
      <div className="flex h-16 shrink-0 items-center justify-center">
        {hasBegun ? (
          <Button
            size="icon"
            aria-label={
              isOver ? 'Play from the start' : isPlaying ? 'Pause' : 'Play'
            }
            onClick={player.toggle}
            className="size-14 rounded-full [&_svg]:size-6"
          >
            {isPlaying ? (
              <PauseIcon aria-hidden fill="currentColor" strokeWidth={0} />
            ) : (
              <PlayIcon
                aria-hidden
                fill="currentColor"
                strokeWidth={0}
                className="translate-x-px"
              />
            )}
          </Button>
        ) : (
          <Button onClick={player.toggle}>
            <PlayIcon aria-hidden fill="currentColor" strokeWidth={0} />
            Start
          </Button>
        )}
      </div>
    </div>
  );
}
