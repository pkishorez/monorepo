import type { FilmProps } from '../../../../../../../../../shared/big-picture/index.ts';
import {
  Arrow,
  Film,
  Part,
  Slab,
  Spotlight,
} from '../../../../../../../../../shared/film/index.ts';

const COLOURS = { task: 'honey', pattern: 'plum' } as const;
const TASKS = [
  { name: 'Book flights', place: 0 },
  { name: 'Buy milk', place: 2 },
  { name: 'Pack bags', place: 1 },
] as const;
const FIELDS = ['Title', 'Project', 'Due'] as const;
const QUESTIONS = [
  { name: 'In Summer trip', cue: 'project', key: 'Primary key', y: 28 },
  { name: 'Due today', cue: 'due', key: 'Index 1', y: 78 },
] as const;

export function KeyedEntityFilm({ reached }: FilmProps) {
  const hasFields = reached('hold');
  const isAsking = reached('find');
  const isTogether = reached('together');
  return (
    <Film>
      {QUESTIONS.map(({ name, cue, key, y }) => (
        <Part key={name} at={[88, y]} isShown={isAsking} after={0.5}>
          <Slab
            size={[160, 40]}
            fill={reached('pattern') ? COLOURS.pattern : 'panel'}
            says={reached(cue) ? name : '?'}
            textSize={15}
          />
          <Part at={[170, 0]} isShown={reached('index')}>
            <Slab size={[108, 40]} fill="panel" says={key} textSize={15} />
          </Part>
        </Part>
      ))}
      {QUESTIONS.map(({ name, y }) => (
        <Arrow
          key={name}
          from={[172, y]}
          to={[198, y]}
          isShown={reached('index') && !isTogether}
        />
      ))}
      {TASKS.map(({ name, place }, i) => (
        <Part
          key={name}
          at={
            isAsking
              ? [160, 128 + (isTogether ? place : i) * 37]
              : [178, (hasFields ? 30 : 48) + i * (hasFields ? 50 : 62)]
          }
          isQuiet={isTogether && place > 1}
        >
          <Slab
            size={[232, isAsking ? 32 : 44]}
            fill={COLOURS.task}
            says={name}
            textSize={17}
          />
        </Part>
      ))}
      {TASKS.map(({ name }, i) => (
        <Part
          key={name}
          at={[36, (hasFields ? 30 : 48) + i * (hasFields ? 50 : 62)]}
          isShown={reached('id') && !isAsking}
          after={i * 0.1}
        >
          <Slab size={[40, 44]} fill="panel" says={`${i + 1}`} textSize={17} />
        </Part>
      ))}
      {FIELDS.map((field, i) => (
        <Part
          key={field}
          at={[62 + i * 98, 190]}
          isShown={hasFields && !isAsking}
          after={isAsking ? 0 : 0.5 + i * 0.1}
        >
          <Slab size={[88, 36]} fill="panel" says={field} textSize={15} />
        </Part>
      ))}
      <Spotlight
        at={[160, 146.5]}
        size={[232, 69]}
        isShown={isTogether}
        after={0.7}
      />
    </Film>
  );
}
