import type { FilmProps } from '../../../../../shared/big-picture/index.ts';
import {
  Arrow,
  Cross,
  Film,
  Part,
  Shake,
  Sheet,
  Slab,
  Spotlight,
  Tick,
  Words,
} from '../../../../../shared/film/index.ts';

const LINES = [
  { name: 'Title', kind: 'text' },
  { name: 'Done', kind: 'yes or no' },
] as const;
const CODERS = [
  { name: 'You', y: 76 },
  { name: 'Agents', y: 156 },
] as const;
const row = (i: number) => -44 + i * 46;

function SchemaLine({
  name,
  kind,
  isChanged = false,
  isBroken = false,
}: {
  readonly name: string;
  readonly kind: string;
  readonly isChanged?: boolean;
  readonly isBroken?: boolean;
}) {
  return (
    <Shake when={isBroken}>
      <Slab
        size={[168, 38]}
        fill={isBroken ? 'rose-soft' : isChanged ? 'plum-soft' : 'card'}
        isDashed={isChanged || isBroken}
        edge={
          isBroken ? 'var(--rose)' : isChanged ? 'var(--plum)' : 'transparent'
        }
      />
      <Words at={[-74, 0]} align="start" size={15}>
        {name}
      </Words>
      <Words at={[74, 0]} align="end" size={14}>
        {kind}
      </Words>
    </Shake>
  );
}

function Padlock() {
  return (
    <>
      <path
        d="M-7 -4V-10A7 7 0 0 1 7 -10V-4"
        fill="none"
        stroke="var(--foreground)"
        strokeWidth="3.5"
      />
      <rect
        x="-12"
        y="-4"
        width="24"
        height="19"
        rx="5"
        fill="var(--foreground)"
      />
    </>
  );
}

export function AgentReadyFilm({ reached }: FilmProps) {
  const isLocked = reached('locks');
  const isTaken = reached('snapshot');
  const isCompared = reached('compare');
  const isEdited = reached('edit') && !reached('table');
  const isAccepted = reached('accept') && !reached('edit');
  const isFailed = reached('fails') && !reached('fix');
  const isFixing = reached('fix') && !reached('table');
  const isInTable = reached('table');
  const isMistaken = reached('mistake') && !isLocked;
  const hasThird = reached('changes') && !reached('edit');
  const verdict = isInTable
    ? 'Checked once more'
    : isFailed
      ? 'No. The test fails.'
      : isEdited
        ? 'An old version changed?'
        : isAccepted
          ? 'Yes. Accept it, and ship.'
          : reached('version')
            ? 'A new version?'
            : 'Are they the same?';
  return (
    <Film>
      {CODERS.map(({ name, y }, i) => (
        <g key={name}>
          <Part
            at={[64, y]}
            isShown={!isTaken && (i === 0 || reached('agents'))}
          >
            <Slab size={[112, 52]} fill="ice" says={name} textSize={19} />
          </Part>
          <Arrow
            from={[128, y]}
            to={[192, y]}
            isShown={!isTaken && (i === 0 || reached('agents'))}
          />
        </g>
      ))}
      <Part at={[isTaken ? 102 : 298, 116]} isShown={isTaken}>
        <Sheet
          size={[192, 216]}
          title={
            isInTable
              ? 'In your table'
              : reached('new')
                ? 'Old snapshot'
                : 'Snapshot'
          }
        />
        {LINES.map(({ name, kind }, i) => (
          <Part key={name} at={[0, row(i)]}>
            <SchemaLine name={name} kind={kind} />
          </Part>
        ))}
        <Part
          at={isAccepted ? [0, row(2)] : [196, row(2)]}
          isShown={isAccepted}
        >
          <SchemaLine name="Who" kind="text" />
        </Part>
      </Part>
      <Part at={[298, 116]}>
        <Sheet
          size={[192, 216]}
          title={reached('new') && !isInTable ? 'New snapshot' : 'Your code'}
        />
        {LINES.map(({ name, kind }, i) => {
          const isBroken = (isEdited || isMistaken) && i === 1;
          return (
            <Part key={name} at={[0, row(i)]}>
              <SchemaLine
                name={name}
                kind={isBroken ? 'a number' : kind}
                isBroken={isBroken}
              />
            </Part>
          );
        })}
        <Part at={[0, row(2)]} isShown={hasThird}>
          <SchemaLine name="Who" kind="text" isChanged={!isAccepted} />
        </Part>
      </Part>
      <Cross at={[384, 96]} isShown={isMistaken} />
      <Part at={[isTaken ? 180 : 376, 28]} isShown={isLocked}>
        <Padlock />
      </Part>
      <Spotlight
        at={[298, 116]}
        size={[182, 206]}
        isShown={reached('new') && !isCompared}
      />
      <Part at={[200, 276]} isShown={isCompared && !isFixing}>
        <Shake when={isFailed}>
          <Slab
            size={[388, 60]}
            fill={
              isFailed
                ? 'rose-soft'
                : isAccepted || isInTable
                  ? 'leaf'
                  : 'panel'
            }
            edge={isFailed ? 'var(--rose)' : 'transparent'}
            says={verdict}
            textSize={20}
          />
        </Shake>
      </Part>
      <Part at={[102, 276]} isShown={isFixing}>
        <Slab size={[188, 60]} fill="leaf" says="A new version" textSize={18} />
      </Part>
      <Part at={[298, 276]} isShown={reached('explicit') && isFixing}>
        <Slab
          size={[188, 60]}
          fill="clay"
          says="Explicit migration"
          textSize={18}
        />
      </Part>
      <Tick at={[374, 250]} isShown={isAccepted || isInTable} />
      <Cross at={[374, 250]} isShown={isFailed} />
    </Film>
  );
}
