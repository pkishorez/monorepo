import type { FilmProps } from '../../../../../../../shared/big-picture/index.ts';
import {
  Film,
  Part,
  Slab,
  Spotlight,
  Words,
} from '../../../../../../../shared/film/index.ts';

const LETTERS = [
  { letter: 'S', word: 'single', x: 62 },
  { letter: 'T', word: 'table', x: 160 },
  { letter: 'D', word: 'design', x: 258 },
] as const;
const ROWS = [
  { name: 'Book flights', fill: 'honey', first: 0, ready: 0 },
  { name: 'Summer trip', fill: 'leaf', first: 1, ready: 2 },
  { name: 'Pack bags', fill: 'honey', first: 2, ready: 1 },
  { name: 'Dark theme', fill: 'sand', first: 3, ready: 3 },
] as const;

export function SingleTableDesignFilm({ reached }: FilmProps) {
  const isTable = reached('table');
  const isReady = reached('ready');
  return (
    <Film>
      {LETTERS.map(({ letter, word, x }, i) => (
        <Part key={word} at={[x, 100]} isShown={!isTable} after={i * 0.05}>
          <Slab
            size={[72, 72]}
            fill={reached('letters') ? 'clay' : 'panel'}
            says={letter}
            textSize={36}
          />
          <Words at={[0, 58]} size={19}>
            {word}
          </Words>
        </Part>
      ))}
      <Part at={[160, 120]} isShown={isTable}>
        <Slab size={[268, 192]} fill="panel" />
      </Part>
      {ROWS.map(({ name, fill, first, ready }) => (
        <Part
          key={name}
          at={[160, 50 + (isReady ? ready : first) * 46]}
          isShown={reached('lives')}
          isQuiet={isReady && ready > 1}
          after={isReady ? 0 : first * 0.1}
        >
          <Slab size={[236, 38]} fill={fill} says={name} textSize={17} />
        </Part>
      ))}
      <Spotlight
        at={[160, 73]}
        size={[236, 84]}
        isShown={isReady}
        after={0.7}
      />
    </Film>
  );
}
