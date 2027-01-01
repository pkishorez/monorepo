import type { FilmProps } from '../../../../../../../../shared/big-picture/index.ts';
import {
  Cross,
  Film,
  Part,
  Sheet,
  Slab,
  Tick,
  Words,
} from '../../../../../../../../shared/film/index.ts';

const KINDS = [
  { name: 'Task', cue: 'task', fill: 'honey' },
  { name: 'Project', cue: 'project', fill: 'leaf' },
  { name: 'Settings', cue: 'settings', fill: 'sand' },
] as const;
const FIELDS = [
  {
    name: 'Title',
    kind: 'text',
    cue: 'title',
    good: 'Buy milk',
    bad: 'Call Maya',
  },
  { name: 'Done', kind: 'yes or no', cue: 'done', good: 'No', bad: 'Maybe' },
  { name: 'Day', kind: 'a day', cue: 'day', good: 'Today', bad: 'Friday' },
] as const;
const row = (i: number) => 148 + i * 56;

export function EntitiesFilm({ reached }: FilmProps) {
  const hasSchema = reached('schema');
  const isSaved = reached('save');
  const isChecked = reached('checked');
  const isWrong = reached('fit');
  const isRefused = reached('refused');
  return (
    <Film>
      {KINDS.map(({ name, cue, fill }, i) => (
        <Part
          key={name}
          at={[70 + i * 130, hasSchema ? 34 : 150]}
          isQuiet={hasSchema && i > 0}
        >
          <Slab
            size={[120, 52]}
            fill={reached(cue) ? fill : 'panel'}
            says={name}
            textSize={19}
          />
        </Part>
      ))}
      <Part at={[104, 192]} isShown={hasSchema} after={0.4}>
        <Sheet size={[196, 240]} title="Schema" />
      </Part>
      {FIELDS.map(({ name, kind, cue }, i) => (
        <Part key={name} at={[104, row(i)]} isShown={reached(cue)}>
          <Slab size={[176, 46]} fill="card" />
          <Words at={[-78, 0]} align="start">
            {name}
          </Words>
          <Words
            at={[78, 0]}
            align="end"
            size={15}
            ink="var(--muted-foreground)"
          >
            {kind}
          </Words>
        </Part>
      ))}
      <Part at={[isSaved ? 304 : 340, 0]} isShown={isSaved && !isWrong}>
        <Words at={[0, 92]}>A new task</Words>
        {FIELDS.map(({ name, good }, i) => (
          <Part key={name} at={[0, row(i)]}>
            <Slab size={[150, 46]} fill="honey" says={good} textSize={17} />
            <Tick at={[74, -16]} isShown={isChecked} />
          </Part>
        ))}
      </Part>
      <Part at={[isWrong ? 304 : 340, 0]} isShown={isWrong} isQuiet={isRefused}>
        <Words at={[0, 92]}>Another task</Words>
        {FIELDS.map(({ name, bad }, i) => (
          <Part key={name} at={[0, row(i)]}>
            <Slab
              size={[150, 46]}
              fill={name === 'Done' ? 'rose-soft' : 'honey'}
              says={bad}
              textSize={17}
            />
          </Part>
        ))}
      </Part>
      <Cross at={[378, row(1) - 16]} isShown={isWrong} />
    </Film>
  );
}
