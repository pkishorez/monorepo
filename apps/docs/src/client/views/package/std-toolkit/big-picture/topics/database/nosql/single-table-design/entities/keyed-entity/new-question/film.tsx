import type { FilmProps } from '../../../../../../../../../../shared/big-picture/index.ts';
import {
  Film,
  Part,
  Slab,
  Words,
} from '../../../../../../../../../../shared/film/index.ts';

const TASKS = [
  { name: 'Book flights', place: 1 },
  { name: 'Buy milk', place: 2 },
  { name: 'Pack bags', place: 0 },
] as const;

export function NewQuestionFilm({ reached }: FilmProps) {
  const hasIndex = reached('index');
  return (
    <Film>
      <Part at={[hasIndex ? 82 : 160, 110]}>
        <Slab size={[146, 188]} fill="panel" />
        <Words at={[0, -70]} size={17}>
          Tasks
        </Words>
        {TASKS.map(({ name }, i) => (
          <Part key={name} at={[0, -32 + i * 44]}>
            <Slab size={[122, 36]} fill="honey" says={name} />
          </Part>
        ))}
      </Part>
      <Part at={[238, 110]} isShown={hasIndex}>
        <Slab size={[146, 188]} fill="panel" />
        <Words at={[0, -70]} size={17}>
          Index 2
        </Words>
      </Part>
      {TASKS.map(({ name, place }, i) => (
        <Part
          key={name}
          at={reached('rows') ? [238, 78 + place * 44] : [82, 78 + i * 44]}
          isShown={reached('rows')}
          after={i * 0.1}
        >
          <Slab size={[122, 36]} fill="honey" says={name} />
        </Part>
      ))}
    </Film>
  );
}
