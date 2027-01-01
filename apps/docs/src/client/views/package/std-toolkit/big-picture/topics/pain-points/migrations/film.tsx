import type { FilmProps } from '../../../../../../shared/big-picture/index.ts';
import {
  Cross,
  Film,
  Part,
  Shake,
  Sheet,
  Slab,
  Words,
} from '../../../../../../shared/film/index.ts';

const COLOURS = { task: 'honey', added: 'plum' } as const;
const ROWS = ['Buy milk', 'Book flights', 'Pack bags'] as const;
const WAYS = [
  { name: 'Implicit', does: 'New shape', cue: 'implicit', x: 104 },
  { name: 'Explicit', does: 'New rows', cue: 'explicit', x: 296 },
] as const;

export function MigrationsFilm({ reached }: FilmProps) {
  const isNew = reached('new');
  const isMissing = reached('missing');
  return (
    <Film>
      <Part at={[282, 134]}>
        <Sheet size={[228, 240]} title="Saved tasks" />
      </Part>
      {ROWS.map((name, i) => (
        <Part
          key={name}
          at={reached('saved') ? [282, 92 + i * 58] : [82, 92]}
          isShown={reached('saved')}
          after={i * 0.14}
        >
          <Part at={[isMissing ? -40 : 0, 0]}>
            <Slab
              size={[120, 46]}
              fill={COLOURS.task}
              says={name}
              textSize={16}
            />
          </Part>
          <Part at={[isMissing ? 62 : 22, 0]} isShown={isMissing}>
            <Shake when={isMissing} after={0.8}>
              <Slab
                size={[76, 46]}
                fill="rose-soft"
                isDashed
                edge="var(--rose)"
                says="Who?"
                textSize={16}
              />
            </Shake>
          </Part>
        </Part>
      ))}
      <Cross at={[386, 22]} isShown={isMissing && !reached('implicit')} />
      <Part at={[82, 134]}>
        <Sheet size={[148, 240]} title="Your app" />
        <Part at={[0, -42]}>
          <Slab
            size={[124, 46]}
            fill={COLOURS.task}
            says="Title"
            textSize={18}
          />
        </Part>
      </Part>
      <Part at={[82, 150]} isShown={isNew}>
        <Slab
          size={[124, 46]}
          fill={COLOURS.added}
          says={reached('who') ? 'Who' : '+'}
          textSize={18}
        />
      </Part>
      {WAYS.map(({ name, does, cue, x }) => (
        <Part key={name} at={[x, 288]} isShown={reached(cue)}>
          <Slab size={[184, 56]} fill="panel" />
          <Words at={[0, -11]} size={18}>
            {name}
          </Words>
          <Words at={[0, 13]}>{does}</Words>
        </Part>
      ))}
    </Film>
  );
}
