import { useEffect, useId, useState } from 'react';
import { motion } from 'motion/react';
import { Bar, SKIP } from './bar.tsx';
import { OpenMap } from './open-map.tsx';
import { useRoom, useTelling } from './player/index.ts';
import { Stage } from './stage/index.ts';

const isOnControl = ({ target }: KeyboardEvent) =>
  target instanceof Element && target.closest('button, a, input') !== null;

function Caption() {
  const { story, at, word, hasBegun, isHeld } = useTelling();
  const line = story[at]?.line;
  return (
    <p className="grid h-28 @2xl/page:h-20 shrink-0 place-items-center px-2 text-center font-semibold tracking-[-0.015em] text-[1.25rem] leading-[1.3] text-balance @2xl/page:text-[1.5625rem]">
      {hasBegun && line ? (
        <motion.span
          key={line.says}
          initial={isHeld ? false : { opacity: 0 }}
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
  const { story, at, word, isPicked, picks, isHeld } = useTelling();
  const [isMapOpen, setIsMapOpen] = useState(false);
  const map = useId();

  useEffect(() => {
    const press = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsMapOpen(false);
      if (event.key === 'ArrowLeft') player.skip(-SKIP);
      if (event.key === 'ArrowRight') player.skip(SKIP);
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
      <div className="relative -mx-4 md:-mx-8 min-h-0 flex-1">
        <div
          className={`absolute inset-0 flex flex-col transition-[filter,opacity] duration-250 ease-out ${isMapOpen ? 'opacity-40 blur-md' : ''}`}
        >
          <div className="relative min-h-0 flex-1">
            <Stage
              root={root}
              story={story}
              at={at}
              word={word}
              isPicked={isPicked}
              picks={picks}
              isHeld={isHeld}
            />
          </div>
          <Caption />
        </div>
        <OpenMap
          id={map}
          isOpen={isMapOpen}
          onClose={() => setIsMapOpen(false)}
        />
      </div>
      <Bar
        isMapOpen={isMapOpen}
        map={map}
        onMap={() => setIsMapOpen(!isMapOpen)}
      />
    </div>
  );
}
