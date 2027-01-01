import type { FilmProps } from '../../../../../../../shared/big-picture/index.ts';
import {
  Film,
  Part,
  Sheet,
  Slab,
} from '../../../../../../../shared/film/index.ts';

const TASKS = ['Book flights', 'Fix door', 'Pack bags', 'Buy milk'] as const;
const FIELDS = [
  { name: 'Title', fill: 'honey' },
  { name: 'Project', fill: 'leaf' },
  { name: 'Day', fill: 'ice' },
] as const;
const QUESTIONS = ['In one project?', 'Due today?'] as const;

export function KeyedEntityFilm({ reached }: FilmProps) {
  const isMany = reached('many');
  const hasIds = reached('id');
  const isTold = reached('looks');
  return (
    <Film>
      {TASKS.map((name, i) => (
        <Part
          key={name}
          at={[200, isMany ? 52 + i * 72 : 160]}
          isShown={!isTold && (isMany || i === 0)}
          after={isTold ? 0 : i * 0.06}
        >
          <Part at={[hasIds ? 34 : 0, 0]}>
            <Slab size={[260, 56]} fill="honey" says={name} textSize={20} />
          </Part>
          <Part at={[-136, 0]} isShown={hasIds} after={i * 0.08}>
            <Slab size={[60, 56]} fill="sand" says={`${i + 1}`} textSize={20} />
          </Part>
        </Part>
      ))}
      <Part at={[102, 160]} isShown={isTold} after={0.3}>
        <Sheet size={[188, 248]} title="What it looks like" />
        {FIELDS.map(({ name, fill }, i) => (
          <Part key={name} at={[0, -46 + i * 62]}>
            <Slab size={[156, 50]} fill={fill} says={name} textSize={19} />
          </Part>
        ))}
      </Part>
      <Part at={[298, 160]} isShown={reached('find')}>
        <Sheet size={[188, 248]} title="How to find it" />
        {QUESTIONS.map((says, i) => (
          <Part key={says} at={[0, -46 + i * 62]}>
            <Slab size={[156, 50]} fill="plum" says={says} textSize={18} />
          </Part>
        ))}
      </Part>
    </Film>
  );
}
