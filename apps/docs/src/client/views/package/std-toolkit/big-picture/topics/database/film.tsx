import type { FilmProps } from '../../../../../shared/big-picture/index.ts';
import {
  Drum,
  Film,
  Part,
  Sheet,
  Slab,
  Words,
} from '../../../../../shared/film/index.ts';

const TASKS = ['Book flights', 'Pack bags', 'Buy milk'] as const;
const IN_APP = 96;
const IN_DATABASE = 262;

export function DatabaseFilm({ reached }: FilmProps) {
  const isClosed = reached('close') && !reached('again');
  const isKept = reached('stay');
  const isBack = reached('asks');
  return (
    <Film>
      <Part at={[200, 80]} isQuiet={isClosed}>
        <Sheet
          size={[384, 140]}
          title={isClosed ? 'Your app is closed' : 'Your app'}
        />
      </Part>
      <Part at={[200, 246]} isShown={isKept}>
        <Drum size={[384, 136]} />
        <Words at={[0, -28]}>Database</Words>
      </Part>
      {TASKS.map((name, i) => (
        <Part
          key={name}
          at={[76 + i * 124, IN_APP]}
          isShown={reached('tasks') && !reached('gone')}
          after={i * 0.1}
        >
          <Slab size={[116, 44]} fill="honey" says={name} />
        </Part>
      ))}
      {TASKS.map((name, i) => (
        <Part
          key={name}
          at={[76 + i * 124, isKept ? IN_DATABASE : IN_APP]}
          isShown={isKept}
          after={i * 0.1}
        >
          <Slab size={[116, 44]} fill="honey" says={name} />
        </Part>
      ))}
      {TASKS.map((name, i) => (
        <Part
          key={name}
          at={[76 + i * 124, isBack ? IN_APP : IN_DATABASE]}
          isShown={isBack}
          after={i * 0.1}
        >
          <Slab size={[116, 44]} fill="honey" says={name} />
        </Part>
      ))}
    </Film>
  );
}
