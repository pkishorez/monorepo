import type { FilmProps } from '../../../../../../../../../../shared/big-picture/index.ts';
import {
  Film,
  Part,
  Sheet,
  Slab,
  Words,
} from '../../../../../../../../../../shared/film/index.ts';

const COLOURS = { project: 'leaf', day: 'ice', title: 'honey' } as const;
const TASKS = [
  {
    title: 'Book flights',
    project: 'Trip',
    day: 'Friday',
    local: 1,
    global: 2,
  },
  { title: 'Pack bags', project: 'Trip', day: 'Today', local: 0, global: 0 },
  { title: 'Fix door', project: 'Home', day: 'Friday', local: 3, global: 3 },
  { title: 'Buy milk', project: 'Home', day: 'Today', local: 2, global: 1 },
] as const;
const row = (place: number) => 84 + place * 44 + (place > 1 ? 14 : 0);

export function GlobalAndLocalFilm({ reached }: FilmProps) {
  const sides = [
    {
      name: 'Local',
      x: 102,
      isTold: reached('local'),
      hasMoved: reached('order'),
      when: 'From the start',
      isSaid: reached('start'),
    },
    {
      name: 'Global',
      x: 298,
      isTold: reached('global'),
      hasMoved: reached('groups'),
      when: 'At any time',
      isSaid: reached('later'),
    },
  ] as const;
  return (
    <Film>
      {sides.map(({ name, x, isTold, hasMoved, when, isSaid }) => (
        <Part key={name} at={[x, 0]} isQuiet={!isTold}>
          <Part at={[0, 142]}>
            <Sheet size={[190, 256]} title={name} />
          </Part>
          {TASKS.map(({ title, project, day, local, global }, i) => {
            const isGlobal = name === 'Global';
            const y = row(hasMoved ? (isGlobal ? global : local) : i);
            return (
              <Part key={title} at={[0, y]}>
                <Part at={[-57, 0]}>
                  <Slab
                    size={[62, 36]}
                    fill={isGlobal && hasMoved ? COLOURS.day : COLOURS.project}
                    says={isGlobal && hasMoved ? day : project}
                    textSize={15}
                  />
                </Part>
                <Part at={[34, 0]}>
                  <Slab
                    size={[112, 36]}
                    fill={COLOURS.title}
                    says={title}
                    textSize={15}
                  />
                </Part>
              </Part>
            );
          })}
          <Part at={[0, 296]} isShown={isSaid}>
            <Words size={18}>{when}</Words>
          </Part>
        </Part>
      ))}
    </Film>
  );
}
