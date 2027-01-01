import type { FilmProps } from '../../../../../shared/big-picture/index.ts';
import { Film, Part, Slab, Words } from '../../../../../shared/film/index.ts';

const COLOURS = { data: 'honey', database: 'leaf-soft' } as const;
const APP = 74;
const DATABASE = 246;
const DATA = ['Tasks', 'Projects', 'Settings'].map((name, i) => ({
  name,
  y: 72 + i * 38,
}));

export function DatabaseFilm({ reached }: FilmProps) {
  const isSaved = reached('saves');
  return (
    <Film>
      <Part at={[APP, 90]}>
        <Slab size={[124, 168]} fill="card" />
        <Words at={[0, -62]}>Your app</Words>
      </Part>
      <Part at={[DATABASE, 90]} isShown={reached('database')}>
        <Slab
          size={[124, 168]}
          fill={COLOURS.database}
          edge={reached('safe') ? 'var(--foreground)' : 'transparent'}
        />
        <Words at={[0, -62]}>Database</Words>
      </Part>
      {DATA.map(({ name, y }, i) => (
        <Part
          key={name}
          at={[isSaved ? DATABASE : APP, y]}
          isShown={reached('remember')}
          after={i * 0.12}
        >
          <Slab size={[100, 30]} fill={COLOURS.data} says={name} />
        </Part>
      ))}
      <Part
        at={[reached('finds') ? APP : DATABASE, 110]}
        isShown={reached('finds')}
      >
        <Slab size={[100, 30]} fill={COLOURS.data} says="Projects" />
      </Part>
    </Film>
  );
}
