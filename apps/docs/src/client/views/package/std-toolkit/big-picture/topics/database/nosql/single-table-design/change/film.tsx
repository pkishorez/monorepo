import type { FilmProps } from '../../../../../../../../shared/big-picture/index.ts';
import { Film, Part, Slab } from '../../../../../../../../shared/film/index.ts';

const COLOURS = { app: 'plum', row: 'honey' } as const;
const ROWS = ['Buy milk', 'Book flights', 'Pack bags'] as const;

export function ChangeFilm({ reached }: FilmProps) {
  const hasGrown = reached('grows');
  const isBrought = reached('bring');
  return (
    <Film>
      <Part at={[82, 40]} isShown={hasGrown} isQuiet after={0.5}>
        <Slab
          size={[140, 52]}
          fill={COLOURS.app}
          says="Old app"
          textSize={18}
        />
      </Part>
      <Part at={[hasGrown ? 238 : 82, 40]}>
        <Slab
          size={[140, 52]}
          fill={COLOURS.app}
          says={hasGrown ? 'New app' : 'Your app'}
          textSize={18}
        />
      </Part>
      {ROWS.map((name, i) => (
        <Part
          key={name}
          at={[isBrought ? 238 : 82, 104 + i * 46]}
          after={i * 0.1}
        >
          <Slab size={[140, 38]} fill={COLOURS.row} says={name} />
        </Part>
      ))}
    </Film>
  );
}
