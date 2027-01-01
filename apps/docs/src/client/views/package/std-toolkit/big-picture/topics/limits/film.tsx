import type { FilmProps } from '../../../../../shared/big-picture/index.ts';
import {
  Cells,
  Film,
  Part,
  Sheet,
  Slab,
  Tick,
  Words,
} from '../../../../../shared/film/index.ts';

const COLOURS = { task: 'honey', project: 'leaf', work: 'clay' } as const;
const MANY = Array.from({ length: 60 }, (_, i) => i);

export function LimitsFilm({ reached }: FilmProps) {
  const isJoins = reached('joins');
  const isAnalytics = reached('analytics');
  const isApps = reached('apps');
  const isForeign = reached('foreign') && !isJoins;
  const isMet = isJoins && !isAnalytics;
  const isMany = isAnalytics && !isApps;
  const isChecked = reached('check');
  return (
    <Film>
      <Part at={[200, 84]} isShown={isForeign || !reached('foreign')}>
        <Words at={[0, -56]} size={18}>
          A task
        </Words>
        <Cells
          cells={[
            { says: 'Plant tree', width: 180, fill: COLOURS.task },
            { says: 'Garden', width: 120, fill: COLOURS.project },
          ]}
          height={60}
          textSize={20}
        />
      </Part>
      <Part at={[200, 236]} isShown={isForeign}>
        <Words at={[0, -56]} size={18}>
          Its project
        </Words>
        <Slab
          size={[304, 60]}
          fill={isChecked ? COLOURS.project : 'none'}
          isDashed={!isChecked}
          edge={isChecked ? 'transparent' : 'var(--muted-foreground)'}
          says={isChecked ? 'Garden' : 'Nobody checks'}
          textSize={20}
        />
      </Part>
      <Tick at={[350, 208]} isShown={isForeign && isChecked} />
      <Part at={[200, 90]} isShown={isMet}>
        <Sheet size={[372, 128]} title="Your app" />
      </Part>
      <Part at={[200, 236]} isShown={isMet}>
        <Sheet size={[372, 136]} title="Your table" />
        <Part at={[-90, 14]}>
          <Slab
            size={[160, 56]}
            fill={COLOURS.task}
            says="Pack bags"
            textSize={19}
          />
        </Part>
        <Part at={[90, 14]}>
          <Slab
            size={[136, 56]}
            fill={COLOURS.project}
            says="Trip"
            textSize={19}
          />
        </Part>
      </Part>
      <Part
        at={[reached('together') ? 130 : 110, reached('together') ? 102 : 250]}
        isShown={isMet}
      >
        <Slab
          size={[160, 56]}
          fill={COLOURS.task}
          says="Pack bags"
          textSize={19}
        />
      </Part>
      <Part
        at={[reached('together') ? 282 : 290, reached('together') ? 102 : 250]}
        isShown={isMet}
      >
        <Slab
          size={[136, 56]}
          fill={COLOURS.project}
          says="Trip"
          textSize={19}
        />
      </Part>
      <Part at={[200, 130]} isShown={isMany}>
        {MANY.map((i) => (
          <rect
            key={i}
            x={-180 + (i % 10) * 36.5}
            y={-112 + Math.floor(i / 10) * 32}
            width="31"
            height="22"
            rx="6"
            fill="var(--honey)"
          />
        ))}
      </Part>
      <Part at={[200, 266]} isShown={isMany} after={0.4}>
        <Slab
          size={[372, 60]}
          fill="panel"
          says="Add up all of them?"
          textSize={20}
        />
      </Part>
      <Part at={[200, 56]} isShown={isApps}>
        <Slab
          size={[372, 76]}
          fill={COLOURS.project}
          says="Your table"
          textSize={21}
        />
      </Part>
      {[
        { name: 'Save one', x: 104 },
        { name: 'Read a few', x: 296 },
      ].map(({ name, x }, i) => (
        <Part key={name} at={[x, 146]} isShown={isApps} after={0.2 + i * 0.15}>
          <Slab
            size={[178, 52]}
            fill={COLOURS.work}
            says={name}
            textSize={18}
          />
        </Part>
      ))}
      {[
        { name: 'Phone', x: 104 },
        { name: 'Laptop', x: 296 },
      ].map(({ name, x }, i) => (
        <Part
          key={name}
          at={[x, 250]}
          isShown={reached('sync')}
          after={i * 0.15}
        >
          <Sheet size={[178, 108]} title={name} />
          <Part at={[0, 14]}>
            <Slab
              size={[146, 46]}
              fill={COLOURS.task}
              says="Buy milk"
              textSize={17}
            />
          </Part>
        </Part>
      ))}
    </Film>
  );
}
