import type { FilmProps } from '../../../../../../../../shared/big-picture/index.ts';
import {
  Film,
  Line,
  Part,
  Slab,
} from '../../../../../../../../shared/film/index.ts';

const COLOURS = { key: 'plum', found: 'clay', other: 'stone-soft' } as const;
const TASKS = ['Buy milk', 'Fix door', 'Call Ada', 'Send plan', 'Book room'];
const FOUND = 2;
const rowAt = (place: number) => 20 + place * 35;

export function KeysFilm({ reached }: FilmProps) {
  return (
    <Film>
      <Line
        from={[64, 90]}
        to={[96, 90]}
        isShown={reached('row')}
        ink="var(--foreground)"
      />
      <Part at={[40, 90]} isShown={reached('key')}>
        <Slab size={[48, 40]} fill={COLOURS.key} says="3" textSize={20} />
      </Part>
      {TASKS.map((name, i) => {
        const isFound = i === FOUND && reached('row');
        return (
          <Part key={name} at={[204, rowAt(i)]}>
            <g transform="translate(-84 0)">
              <Slab
                size={[40, 29]}
                fill={isFound ? COLOURS.key : COLOURS.other}
                says={`${i + 1}`}
              />
            </g>
            <g transform="translate(24 0)">
              <Slab
                size={[168, 29]}
                fill={isFound ? COLOURS.found : COLOURS.other}
                says={name}
              />
            </g>
          </Part>
        );
      })}
    </Film>
  );
}
