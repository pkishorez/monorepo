import type { FilmProps } from '../../../../../../shared/big-picture/index.ts';
import {
  Arrow,
  Cross,
  Film,
  Part,
  Shake,
  Sheet,
  Slab,
  Words,
} from '../../../../../../shared/film/index.ts';

const COLOURS = { Project: 'leaf', Task: 'honey' } as const;
const KINDS = [
  { kind: 'Project', cue: 'project', x: 102 },
  { kind: 'Task', cue: 'task', x: 298 },
] as const;
const ROWS = [
  { kind: 'Project', name: 'Trip', own: 126 },
  { kind: 'Task', name: 'Book flights', own: 126 },
  { kind: 'Task', name: 'Pack bags', own: 176 },
  { kind: 'Project', name: 'Home', own: 176 },
  { kind: 'Task', name: 'Buy milk', own: 226 },
] as const;

export function EntitiesFilm({ reached }: FilmProps) {
  const isShared = reached('share');
  const isNamed = reached('name');
  const isOwn = reached('own');
  const isAlone = reached('alone');
  const isLinked = reached('belongs');
  const hasId = reached('id');
  const isDeleted = reached('delete');
  const isDangling = reached('dangling');
  const isMine = reached('app');
  const isList = isShared && !isLinked;
  return (
    <Film>
      <Part at={[200, 192]} isShown={isShared && !isOwn}>
        <Sheet size={[392, 248]} title="One table" />
      </Part>
      {KINDS.map(({ kind, cue, x }) => {
        const isHidden =
          kind === 'Project' && ((isAlone && !isLinked) || isDeleted);
        return (
          <g key={kind}>
            <Part at={[x, 192]} isShown={isOwn && !isHidden && !isLinked}>
              <Sheet size={[188, 248]} />
            </Part>
            <Part at={[x, 146]} isShown={isLinked && !isHidden}>
              <Sheet size={[172, 160]} />
            </Part>
            <Part at={[x, isShared ? 32 : 160]} isShown={!isHidden}>
              <Slab
                size={[isShared ? 132 : 160, isShared ? 44 : 72]}
                fill={reached(cue) ? COLOURS[kind] : 'panel'}
                says={reached(cue) ? kind : ''}
                textSize={20}
              />
            </Part>
          </g>
        );
      })}
      {ROWS.map(({ kind, name, own }, i) => {
        const x = kind === 'Project' ? 102 : 298;
        const isHidden = kind === 'Project' && isAlone;
        return (
          <Part
            key={name}
            at={isOwn ? [x, own] : [200, isShared ? 122 + i * 40 : 160]}
            isShown={isList && !isHidden}
            after={isOwn ? 0 : i * 0.08}
          >
            <Part at={[isNamed ? 36 : 0, 0]}>
              <Slab size={[104, 34]} fill={COLOURS[kind]} says={name} />
            </Part>
            <Part at={[isNamed ? -54 : 0, 0]} isShown={isNamed}>
              <Slab size={[68, 34]} fill="stone" says={kind} />
            </Part>
          </Part>
        );
      })}
      <Part at={[102, 112]} isShown={isLinked && !isDeleted}>
        <Words>Id</Words>
        <Part at={[0, 36]}>
          <Slab size={[140, 44]} fill="leaf" says="Trip" textSize={19} />
        </Part>
      </Part>
      <Part at={[102, 148]} isShown={isDangling}>
        <Shake when={isDangling && !isMine} after={0.4}>
          <Slab
            size={[140, 44]}
            fill="rose-soft"
            isDashed
            edge="var(--rose)"
            says="Trip?"
            textSize={19}
          />
        </Shake>
      </Part>
      <Part at={[298, 98]} isShown={isLinked}>
        <Slab size={[140, 36]} fill="honey" says="Book flights" textSize={18} />
      </Part>
      <Part at={[298, 134]} isShown={hasId}>
        <Words>Project</Words>
      </Part>
      <Part at={hasId ? [298, 170] : [102, 148]} isShown={hasId}>
        <Slab size={[140, 44]} fill="leaf" says="Trip" textSize={19} />
      </Part>
      <Arrow from={[222, 168]} to={[178, 152]} isShown={hasId} />
      <Cross at={[172, 126]} isShown={isDangling} />
      <Part at={[200, 278]} isShown={isMine}>
        <Slab
          size={[384, 56]}
          fill="clay"
          says="Your app checks it"
          textSize={20}
        />
      </Part>
    </Film>
  );
}
