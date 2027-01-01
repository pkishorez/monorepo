import type { FilmProps } from '../../../../../../../../shared/big-picture/index.ts';
import {
  Film,
  Part,
  Slab,
  Tick,
} from '../../../../../../../../shared/film/index.ts';

const KINDS = [
  { name: 'Task', cue: 'task', fill: 'honey' },
  { name: 'Project', cue: 'project', fill: 'leaf' },
  { name: 'Settings', cue: 'settings', fill: 'sand' },
] as const;
const FIELDS = ['Title: text', 'Done: yes, no', 'Due: a day'] as const;

export function EntitiesFilm({ reached }: FilmProps) {
  const hasSchema = reached('schema');
  const isSaved = reached('save');
  return (
    <Film>
      {KINDS.map(({ name, cue, fill }, i) => (
        <Part
          key={name}
          at={[56 + i * 104, hasSchema ? 34 : 110]}
          isQuiet={hasSchema && i > 0}
        >
          <Slab
            size={[96, 46]}
            fill={reached(cue) ? fill : 'panel'}
            says={name}
            textSize={17}
          />
        </Part>
      ))}
      <Part at={[84, 140]} isShown={hasSchema} after={0.5}>
        <Slab size={[152, 140]} fill="panel" />
        {FIELDS.map((field, i) => (
          <Part key={field} at={[0, -42 + i * 42]}>
            <Slab size={[128, 34]} fill="card" says={field} textSize={15} />
          </Part>
        ))}
      </Part>
      <Part at={[isSaved ? 242 : 270, 140]} isShown={isSaved}>
        <Slab size={[128, 46]} fill="honey" says="Buy milk" textSize={17} />
      </Part>
      <Tick at={[302, 116]} isShown={reached('checks')} />
    </Film>
  );
}
