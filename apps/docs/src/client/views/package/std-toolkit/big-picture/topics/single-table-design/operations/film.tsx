import type { FilmProps } from '../../../../../../shared/big-picture/index.ts';
import {
  Cells,
  Film,
  Part,
  Sheet,
  Slab,
  Spotlight,
  Tick,
} from '../../../../../../shared/film/index.ts';

const OPERATIONS = ['Insert', 'Query', 'Get', 'Update', 'Delete'] as const;
const TASKS = [
  { id: '1', title: 'Book flights', project: 'Trip', day: 'Today' },
  { id: '2', title: 'Fix door', project: 'Home', day: 'Friday' },
  { id: '3', title: 'Pack bags', project: 'Trip', day: 'Friday' },
  { id: '4', title: 'Buy milk', project: 'Home', day: 'Today' },
] as const;
const MINE = '4';
const IN_PRIMARY = { 1: 136, 2: 222, 3: 174, 4: 260 } as const;
const IN_GSI = { 1: 136, 2: 222, 3: 260, 4: 174 } as const;
const IN_GSI_MOVED = { 1: 136, 2: 184, 3: 222, 4: 260 } as const;
const PRIMARY = 102;
const GSI = 298;
const APP = 38;

export function OperationsFilm({ reached }: FilmProps) {
  const now = OPERATIONS.findLast((name) => reached(name.toLowerCase()));
  const isQuery = now === 'Query';
  const isGet = now === 'Get';
  const isKept = reached('keys') && !reached('delete');
  const isFriday = reached('friday');
  const isMoved = reached('moved');
  const isSettled = reached('settled') && !reached('delete');
  const gsi = isMoved ? IN_GSI_MOVED : IN_GSI;
  return (
    <Film>
      <Part at={[200, APP]}>
        <Sheet size={[392, 64]} />
      </Part>
      <Part at={[62, APP]}>
        <Slab
          size={[100, 44]}
          fill={now === undefined ? 'card' : 'clay'}
          says={now ?? 'Your app'}
          textSize={18}
        />
      </Part>
      <Part at={[252, APP]} isShown={now !== undefined && !isQuery && !isGet}>
        <Cells
          cells={[
            { says: 'Buy milk', width: 100, fill: 'honey' },
            { says: 'Home', width: 74, fill: 'leaf' },
            { says: isFriday ? 'Friday' : 'Today', width: 74, fill: 'ice' },
          ]}
          height={40}
          textSize={17}
        />
      </Part>
      <Part at={[252, APP]} isShown={isQuery}>
        <Slab size={[256, 40]} fill="plum" says="Due today?" textSize={18} />
      </Part>
      <Part at={[252, APP]} isShown={isGet}>
        <Slab size={[256, 40]} fill="plum" says="Task 4?" textSize={18} />
      </Part>
      <Part at={[PRIMARY, 198]}>
        <Sheet size={[192, 232]} title="Primary index" />
      </Part>
      <Part at={[GSI, 198]}>
        <Sheet size={[192, 232]} title="GSI1" />
      </Part>
      {TASKS.map(({ id, title, project, day }) => {
        const isMine = id === MINE;
        const isOnApp = isMine && !reached('keys');
        const isShown = !isMine || isKept;
        return (
          <g key={id}>
            <Part
              at={isOnApp ? [252, APP] : [PRIMARY, IN_PRIMARY[id]]}
              isShown={isShown}
              isQuiet={isQuery || (isGet && !isMine)}
            >
              <Cells
                cells={[
                  { says: project, width: 54, fill: 'leaf' },
                  { says: id, width: 26, fill: 'sand' },
                  { says: title, width: 92, fill: 'honey' },
                ]}
                textSize={14}
              />
            </Part>
            <Part
              at={isOnApp ? [252, APP] : [GSI, gsi[id]]}
              isShown={isShown}
              isQuiet={isGet || (isQuery && day !== 'Today')}
              after={isOnApp || isMoved ? 0 : 0.15}
            >
              <Cells
                cells={[
                  {
                    says: isMine && isMoved ? 'Friday' : day,
                    width: 54,
                    fill: 'ice',
                  },
                  { says: id, width: 26, fill: 'sand' },
                  { says: title, width: 92, fill: 'honey' },
                ]}
                textSize={14}
              />
            </Part>
          </g>
        );
      })}
      <Spotlight at={[GSI, 155]} size={[180, 70]} isShown={isQuery} />
      <Spotlight at={[PRIMARY, 260]} size={[180, 32]} isShown={isGet} />
      <Spotlight
        at={[GSI, 222]}
        size={[180, 108]}
        isShown={isMoved && !reached('settled')}
      />
      <Tick at={[PRIMARY + 88, 90]} isShown={isSettled} />
      <Tick at={[GSI + 88, 90]} isShown={isSettled} />
    </Film>
  );
}
