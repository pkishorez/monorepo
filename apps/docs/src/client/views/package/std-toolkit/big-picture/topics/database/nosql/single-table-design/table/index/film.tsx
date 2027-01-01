import { motion } from 'motion/react';
import type { FilmProps } from '../../../../../../../../../shared/big-picture/index.ts';
import {
  Ask,
  Film,
  Part,
  Sheet,
  Slab,
  Spotlight,
  Words,
} from '../../../../../../../../../shared/film/index.ts';

const COLOURS = { project: 'leaf', day: 'ice', title: 'honey' } as const;
const TASKS = [
  {
    title: 'Book flights',
    project: 'Trip',
    day: 'Friday',
    byDay: 214,
    moved: 178,
  },
  { title: 'Pack bags', project: 'Trip', day: 'Today', byDay: 132, moved: 214 },
  { title: 'Buy milk', project: 'Home', day: 'Today', byDay: 168, moved: 132 },
  { title: 'Fix door', project: 'Home', day: 'Friday', byDay: 250, moved: 250 },
] as const;
const PRIMARY = 102;
const INDEX = 298;
const row = (place: number) => 132 + place * 36 + (place > 1 ? 10 : 0);

function Reader({ isShown }: { readonly isShown: boolean }) {
  return (
    <motion.rect
      x="18"
      width="364"
      height="42"
      rx="14"
      fill="none"
      stroke="var(--foreground)"
      strokeWidth="2.5"
      initial={false}
      animate={{
        opacity: isShown ? 1 : 0,
        y: isShown ? [0, 1, 2, 3].map((i) => row(i) - 21) : row(0) - 21,
      }}
      transition={{
        opacity: { duration: 0.3 },
        y: { duration: isShown ? 2 : 0, ease: 'easeInOut' },
      }}
    />
  );
}

export function IndexFilm({ reached }: FilmProps) {
  const isSpread = reached('spread');
  const hasIndex = reached('index');
  const isCopied = reached('again');
  const isOtherKey = reached('other');
  const isByDay = reached('day');
  const isAskedAgain = reached('more');
  const hasWays = reached('way');
  const hasMoved = reached('moves');
  const isShared = reached('plain');
  return (
    <Film>
      <Part at={[hasIndex ? INDEX : PRIMARY, 196]} isShown={hasIndex}>
        <Sheet size={[192, 240]} title={isShared ? 'Index 1' : 'An index'} />
      </Part>
      <Part at={[PRIMARY, 196]} isShown={hasIndex}>
        <Sheet size={[192, 240]} title="Primary key" />
      </Part>
      {TASKS.map(({ title, project, day }, i) => {
        const isToday = day === 'Today';
        const isDim = isAskedAgain && !hasWays;
        return (
          <g key={title}>
            <Part
              at={[hasIndex ? 44 : 62, row(i)]}
              isQuiet={isDim || (isSpread && !hasIndex)}
            >
              <Slab
                size={[hasIndex ? 62 : 76, 32]}
                fill={COLOURS.project}
                says={project}
                textSize={15}
              />
            </Part>
            <Part
              at={[hasIndex ? 136 : 200, row(i)]}
              isQuiet={isDim || (isSpread && !hasIndex && !isToday)}
            >
              <Slab
                size={[hasIndex ? 112 : 176, 32]}
                fill={COLOURS.title}
                says={title}
                textSize={15}
              />
            </Part>
            <Part
              at={[338, row(i)]}
              isShown={!hasIndex}
              isQuiet={isSpread && !isToday}
            >
              <Slab size={[76, 32]} fill={COLOURS.day} says={day} />
            </Part>
          </g>
        );
      })}
      {TASKS.map(({ title, project, day, byDay, moved }, i) => {
        const isMover = title === 'Pack bags';
        const y = isByDay ? (hasMoved ? moved : byDay) : row(i);
        const isDim = isAskedAgain && !hasWays && day !== 'Today';
        return (
          <g key={title}>
            <Part
              at={[isCopied ? 240 : 44, y]}
              isShown={isCopied}
              isQuiet={isDim}
              after={isByDay ? 0 : i * 0.1}
            >
              <Slab
                size={[62, 32]}
                fill={
                  isByDay ? COLOURS.day : isOtherKey ? 'card' : COLOURS.project
                }
                says={
                  isByDay
                    ? hasMoved && isMover
                      ? 'Friday'
                      : day
                    : isOtherKey
                      ? '?'
                      : project
                }
              />
            </Part>
            <Part
              at={[isCopied ? 332 : 136, y]}
              isShown={isCopied}
              isQuiet={isDim}
              after={isByDay ? 0 : i * 0.1}
            >
              <Slab
                size={[112, 32]}
                fill={COLOURS.title}
                says={title}
                textSize={15}
              />
            </Part>
          </g>
        );
      })}
      <Part at={[240, 286]} isShown={isShared}>
        <Slab size={[62, 32]} fill={COLOURS.day} says="Friday" textSize={15} />
      </Part>
      <Part at={[332, 286]} isShown={isShared}>
        <Slab
          size={[112, 32]}
          fill={COLOURS.project}
          says="Trip"
          textSize={15}
        />
      </Part>
      <Reader isShown={reached('every') && !hasIndex} />
      <Part at={[PRIMARY, 30]} isShown={hasWays}>
        <Ask says="Tasks in Trip?" width={156} />
      </Part>
      <Part at={[hasIndex ? INDEX : 200, 30]} isShown={reached('today')}>
        <Ask says="Due today?" width={156} />
      </Part>
      <Part at={[200, 84]} isShown={isSpread && !hasIndex}>
        <Words size={17}>In two groups</Words>
      </Part>
      <Spotlight
        at={[INDEX, row(0) + 18]}
        size={[178, 68]}
        isShown={isAskedAgain && !hasWays}
      />
    </Film>
  );
}
