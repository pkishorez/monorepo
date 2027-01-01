import type { FilmProps } from '../../../../../shared/big-picture/index.ts';
import {
  Film,
  Part,
  Slab,
  Spotlight,
} from '../../../../../shared/film/index.ts';

const THINGS = [
  { name: 'Buy milk', fill: 'honey' },
  { name: 'Summer trip', fill: 'leaf' },
  { name: 'Dark theme', fill: 'sand' },
] as const;
const FOUND = 'Summer trip';

export function DatabaseFilm({ reached }: FilmProps) {
  return (
    <Film>
      <Part at={[160, 110]}>
        <Slab size={[248, 196]} fill="panel" />
      </Part>
      {THINGS.map(({ name, fill }, i) => (
        <Part
          key={name}
          at={[160, reached('remember') ? 52 + i * 58 : 72 + i * 58]}
          isShown={reached('remember')}
          isQuiet={reached('finds') && name !== FOUND}
          after={i * 0.14}
        >
          <Slab size={[216, 46]} fill={fill} says={name} textSize={18} />
        </Part>
      ))}
      <Spotlight at={[160, 110]} size={[216, 46]} isShown={reached('finds')} />
    </Film>
  );
}
