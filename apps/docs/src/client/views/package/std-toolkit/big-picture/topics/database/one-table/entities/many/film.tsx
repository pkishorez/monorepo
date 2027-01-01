import type { FilmProps } from '../../../../../../../../shared/big-picture/index.ts';
import { Film, Part, Slab } from '../../../../../../../../shared/film/index.ts';

const COLOURS = { thing: 'clay', id: 'plum' } as const;
const TASKS = ['Buy milk', 'Fix door', 'Call Ada', 'Send plan', 'Book room'];
const FIRST = 2;
const rowAt = (place: number) => 20 + place * 35;

export function ManyFilm({ reached }: FilmProps) {
  return (
    <Film>
      {TASKS.map((name, i) => {
        const isShown = i < FIRST ? reached('many') : reached('growing');
        const after = (i < FIRST ? i : i - FIRST) * 0.25;
        return (
          <g key={name}>
            <Part
              at={[reached('id') ? 68 : 130, rowAt(i)]}
              isShown={reached('id')}
              after={i * 0.06}
            >
              <Slab size={[44, 29]} fill={COLOURS.id} says={`${i + 1}`} />
            </Part>
            <Part
              at={[184, isShown ? rowAt(i) : rowAt(Math.max(0, i - 1))]}
              isShown={isShown}
              after={reached('id') ? 0 : after}
            >
              <Slab size={[172, 29]} fill={COLOURS.thing} says={name} />
            </Part>
          </g>
        );
      })}
    </Film>
  );
}
