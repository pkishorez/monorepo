import type { FilmProps } from '../../../../../../shared/big-picture/index.ts';
import {
  Ask,
  Film,
  Part,
  Sheet,
  Slab,
  Spotlight,
} from '../../../../../../shared/film/index.ts';

const KINDS = [
  { name: 'Documents', x: 70 },
  { name: 'DynamoDB', x: 200 },
  { name: 'Graphs', x: 330 },
] as const;
const QUESTIONS = [
  {
    asks: 'Tasks in Trip?',
    cue: 'first',
    x: 102,
    answer: ['Book flights', 'Pack bags'],
  },
  {
    asks: 'Due today?',
    cue: 'second',
    x: 298,
    answer: ['Pack bags', 'Buy milk'],
  },
] as const;

export function NosqlFilm({ reached }: FilmProps) {
  const isPicked = reached('one');
  const isStyle = reached('dynamo');
  const isAsking = reached('questions');
  const isAnswered = reached('answer');
  return (
    <Film>
      {KINDS.map(({ name, x }) => {
        const isOurs = name === 'DynamoDB';
        return (
          <Part
            key={name}
            at={[x, isOurs && isStyle ? 32 : 160]}
            isShown={isOurs || !isStyle}
            isQuiet={isPicked && !isOurs}
          >
            <Slab
              size={[120, 56]}
              fill={isPicked && isOurs ? 'clay' : 'panel'}
              says={name}
              textSize={17}
            />
          </Part>
        );
      })}
      {QUESTIONS.map(({ asks, cue, x, answer }, i) => (
        <g key={cue}>
          <Part at={[x, 228]} isShown={isAnswered} after={i * 0.15}>
            <Sheet size={[184, 136]} />
          </Part>
          {answer.map((name, at) => (
            <Part
              key={name}
              at={[x, 202 + at * 52]}
              isShown={isAnswered}
              after={0.2 + i * 0.15 + at * 0.1}
            >
              <Slab size={[156, 42]} fill="honey" says={name} textSize={17} />
            </Part>
          ))}
          <Part at={[x, 108]} isShown={isAsking} after={i * 0.15}>
            <Ask says={reached(cue) ? asks : '?'} width={156} />
          </Part>
        </g>
      ))}
      <Spotlight at={[298, 228]} size={[156, 94]} isShown={reached('reads')} />
    </Film>
  );
}
