import type { FilmProps } from '../../../../../../../../../../shared/big-picture/index.ts';
import {
  Ask,
  Film,
  Part,
  Sheet,
  Slab,
} from '../../../../../../../../../../shared/film/index.ts';

const TASKS = [
  { title: 'Book flights', done: 'Done', place: 2 },
  { title: 'Pack bags', done: 'Open', place: 0 },
  { title: 'Buy milk', done: 'Done', place: 3 },
  { title: 'Fix door', done: 'Open', place: 1 },
] as const;
const row = (i: number) => 128 + i * 48;

export function NewQuestionFilm({ reached }: FilmProps) {
  const hasIndex = reached('index');
  const isFilled = reached('rows');
  return (
    <Film>
      <Part at={[hasIndex ? 298 : 200, 190]} isShown={hasIndex}>
        <Sheet size={[192, 248]} title="A new index" />
      </Part>
      <Part at={[hasIndex ? 102 : 200, 190]}>
        <Sheet size={[192, 248]} title="Your tasks" />
        {TASKS.map(({ title }, i) => (
          <Part key={title} at={[0, row(i) - 190]}>
            <Slab size={[168, 38]} fill="honey" says={title} textSize={17} />
          </Part>
        ))}
      </Part>
      {TASKS.map(({ title, done, place }, i) => (
        <Part
          key={title}
          at={isFilled ? [298, row(place)] : [102, row(i)]}
          isShown={isFilled}
          after={i * 0.15}
        >
          <Part at={[-57, 0]}>
            <Slab
              size={[62, 38]}
              fill={done === 'Open' ? 'plum' : 'sand'}
              says={done}
              textSize={15}
            />
          </Part>
          <Part at={[34, 0]}>
            <Slab size={[112, 38]} fill="honey" says={title} textSize={15} />
          </Part>
        </Part>
      ))}
      <Part at={[hasIndex ? 298 : 200, 30]} isShown={reached('open')}>
        <Ask says="Open tasks?" width={156} />
      </Part>
    </Film>
  );
}
