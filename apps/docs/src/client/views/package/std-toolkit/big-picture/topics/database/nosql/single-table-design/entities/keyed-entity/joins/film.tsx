import type { FilmProps } from '../../../../../../../../../../shared/big-picture/index.ts';
import {
  Film,
  Part,
  Sheet,
  Slab,
  Words,
} from '../../../../../../../../../../shared/film/index.ts';

const COLOURS = { task: 'honey', project: 'leaf' } as const;
const TASKS = ['Book flights', 'Pack bags'] as const;
const OLD = 'Trip';
const NEW = 'Italy';

export function JoinsFilm({ reached }: FilmProps) {
  const isCopied = reached('copy');
  const hasTask = reached('ask');
  const hasProject = reached('project');
  const isRenamed = reached('changes');
  const isFixed = reached('every');
  return (
    <Film>
      <Part at={[200, 62]}>
        <Sheet size={[384, 112]} title="Your app" />
      </Part>
      <Part at={[200, 234]}>
        <Sheet size={[384, 164]} title="Your table" />
      </Part>
      <Part at={[294, 74]} isShown={!hasProject}>
        <Slab
          size={[130, 50]}
          fill="none"
          isDashed
          edge="var(--muted-foreground)"
          says={reached('name') ? 'Project?' : ''}
          textSize={17}
        />
      </Part>
      {TASKS.map((name, i) => (
        <g key={name}>
          <Part at={[100, 216 + i * 56]}>
            <Slab
              size={[150, 46]}
              fill={COLOURS.task}
              says={name}
              textSize={17}
            />
          </Part>
          <Part
            at={isCopied ? [218, 216 + i * 56] : [326, 216]}
            isShown={isCopied}
            after={i * 0.12}
          >
            <Slab
              size={[76, 46]}
              fill={COLOURS.project}
              says={isFixed ? NEW : OLD}
              textSize={17}
              {...(isRenamed && !isFixed && { edge: 'var(--rose)' })}
            />
          </Part>
        </g>
      ))}
      <Part at={[326, 216]}>
        <Slab
          size={[96, 46]}
          fill={COLOURS.project}
          says={isRenamed ? NEW : OLD}
          textSize={17}
        />
      </Part>
      <Part at={hasTask ? [148, 74] : [100, 216]} isShown={hasTask}>
        <Slab
          size={[150, 50]}
          fill={COLOURS.task}
          says={TASKS[0]}
          textSize={17}
        />
      </Part>
      <Part at={hasProject ? [294, 74] : [326, 216]} isShown={hasProject}>
        <Slab
          size={[130, 50]}
          fill={COLOURS.project}
          says={isFixed ? NEW : OLD}
          textSize={17}
        />
      </Part>
      <Part at={[326, 272]} isShown={isRenamed && !isFixed}>
        <Words size={15}>New name</Words>
      </Part>
    </Film>
  );
}
