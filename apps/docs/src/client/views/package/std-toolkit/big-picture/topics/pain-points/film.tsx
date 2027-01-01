import type { FilmProps } from '../../../../../shared/big-picture/index.ts';
import { Film, Line, Part, Slab } from '../../../../../shared/film/index.ts';

const POINTS = [
  { name: 'Migrations', cue: 'first', fill: 'clay', x: 102 },
  { name: 'Joins', cue: 'second', fill: 'honey', x: 298 },
] as const;

export function PainPointsFilm({ reached }: FilmProps) {
  return (
    <Film>
      {POINTS.map(({ name, cue, fill, x }) => (
        <g key={name}>
          <Line from={[x, 112]} to={[x, 164]} isShown={reached(cue)} />
          <Part at={[x, 212]} isShown={reached(cue)} after={0.2}>
            <Slab size={[188, 92]} fill={fill} says={name} textSize={24} />
          </Part>
        </g>
      ))}
      <Part at={[200, 76]}>
        <Slab
          size={[384, 68]}
          fill="stone"
          says="Single table design"
          textSize={22}
        />
      </Part>
    </Film>
  );
}
