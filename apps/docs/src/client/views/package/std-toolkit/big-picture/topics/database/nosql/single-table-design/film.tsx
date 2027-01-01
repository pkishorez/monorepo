import type { FilmProps } from '../../../../../../../shared/big-picture/index.ts';
import {
  Film,
  Part,
  Sheet,
  Slab,
  Spotlight,
  Words,
} from '../../../../../../../shared/film/index.ts';

const LETTERS = [
  { letter: 'S', word: 'single', x: 76 },
  { letter: 'T', word: 'table', x: 200 },
  { letter: 'D', word: 'design', x: 324 },
] as const;
const KINDS = [
  { name: 'Tasks', x: 70 },
  { name: 'Projects', x: 200 },
  { name: 'Settings', x: 330 },
] as const;
const ROWS = [
  { name: 'Book flights', key: 'Task, Trip', fill: 'honey', x: 70, y: 142 },
  { name: 'Pack bags', key: 'Task, Trip', fill: 'honey', x: 70, y: 190 },
  { name: 'Trip', key: 'Project', fill: 'leaf', x: 200, y: 142 },
  { name: 'Home', key: 'Project', fill: 'leaf', x: 200, y: 190 },
  { name: 'Dark theme', key: 'Settings', fill: 'sand', x: 330, y: 142 },
] as const;

export function SingleTableDesignFilm({ reached }: FilmProps) {
  const isApart = reached('each');
  const isOne = reached('one');
  const hasKeys = reached('key');
  const isTogether = reached('together');
  return (
    <Film>
      {LETTERS.map(({ letter, word, x }, i) => (
        <Part key={word} at={[x, 140]} isShown={!isApart} after={i * 0.05}>
          <Slab
            size={[92, 92]}
            fill={reached('letters') ? 'clay' : 'panel'}
            says={letter}
            textSize={46}
          />
          <Words at={[0, 74]} size={22}>
            {word}
          </Words>
        </Part>
      ))}
      {KINDS.map(({ name, x }, i) => (
        <Part
          key={name}
          at={[x, 150]}
          isShown={isApart && !isOne}
          after={i * 0.1}
        >
          <Sheet size={[124, 156]} title={name} />
        </Part>
      ))}
      <Part at={[200, 160]} isShown={isOne}>
        <Sheet size={[384, 300]} title="One table" />
      </Part>
      {ROWS.map(({ name, key, fill, x, y }, i) => (
        <g key={name}>
          <Part
            at={[94, 72 + i * 50]}
            isShown={hasKeys}
            isQuiet={isTogether && i > 1}
            after={i * 0.08}
          >
            <Slab
              size={[132, 40]}
              fill="card"
              says={isTogether || i > 1 ? key : 'Task'}
            />
          </Part>
          <Part
            at={isOne ? [hasKeys ? 276 : 200, 72 + i * 50] : [x, y]}
            isShown={isApart}
            isQuiet={isTogether && i > 1}
            after={isApart && !isOne ? 0.2 : 0}
          >
            <Slab size={[108, 38]} fill={fill} says={name} />
          </Part>
        </g>
      ))}
      <Spotlight
        at={[179, 97]}
        size={[306, 92]}
        isShown={isTogether}
        after={0.2}
      />
    </Film>
  );
}
