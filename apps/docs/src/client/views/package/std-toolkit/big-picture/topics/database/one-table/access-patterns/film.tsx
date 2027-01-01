import type { FilmProps } from '../../../../../../../shared/big-picture/index.ts';
import {
  Film,
  Part,
  Slab,
  Words,
} from '../../../../../../../shared/film/index.ts';

const COLOURS = {
  question: 'plum',
  answer: 'clay',
  other: 'stone-soft',
} as const;
const ROWS = [
  { project: 'Home', task: 'Buy milk', first: 0, sorted: 0 },
  { project: 'Home', task: 'Fix door', first: 2, sorted: 1 },
  { project: 'Home', task: 'Call Ada', first: 4, sorted: 2 },
  { project: 'Work', task: 'Send plan', first: 1, sorted: 3 },
  { project: 'Work', task: 'Book room', first: 3, sorted: 4 },
] as const;
const rowAt = (place: number) => 66 + place * 26;

export function AccessPatternsFilm({ reached }: FilmProps) {
  const isSorted = reached('order');
  return (
    <Film>
      <Part at={[160, 20]} isShown={reached('question')}>
        <Slab size={[272, 36]} fill={COLOURS.question} />
      </Part>
      <Part at={[160, 20]} isShown={reached('question') && !reached('example')}>
        <Words size={20} ink="var(--on-colour)">
          ?
        </Words>
      </Part>
      <Part at={[160, 20]} isShown={reached('example')}>
        <Words ink="var(--on-colour)">Which tasks are in Home?</Words>
      </Part>
      {ROWS.map(({ project, task, first, sorted }) => {
        const isAnswer = isSorted && project === 'Home';
        const ink = isAnswer ? 'var(--on-colour)' : 'var(--foreground)';
        return (
          <Part
            key={task}
            at={[160, rowAt(isSorted ? sorted : first)]}
            isShown={reached('example')}
            after={isSorted ? 0 : 0.5}
          >
            <Slab
              size={[216, 23]}
              fill={isAnswer ? COLOURS.answer : COLOURS.other}
            />
            <Words at={[-96, 0]} align="start" ink={ink}>
              {project}
            </Words>
            <Words at={[96, 0]} align="end" ink={ink}>
              {task}
            </Words>
          </Part>
        );
      })}
    </Film>
  );
}
