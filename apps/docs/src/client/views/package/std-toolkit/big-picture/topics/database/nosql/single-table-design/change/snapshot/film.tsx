import type { FilmProps } from '../../../../../../../../../shared/big-picture/index.ts';
import {
  Cross,
  Film,
  Part,
  Sheet,
  Slab,
  Spotlight,
  Tick,
  Words,
} from '../../../../../../../../../shared/film/index.ts';

const LINES = [
  { name: 'Title', kind: 'text' },
  { name: 'Done', kind: 'yes or no' },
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
    <>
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
    </>
  );
}

export function SnapshotFilm({ reached }: FilmProps) {
  const isTaken = reached('snapshot');
  const isChanged = reached('changes');
  const hasNew = reached('new');
  const isCompared = reached('compare');
  const isAsked = reached('read');
  const isUpdated = reached('update') && !reached('edited');
  const isEdited = reached('edited') && !reached('table');
  const isFailed = reached('fails') && !reached('table');
  const isInTable = reached('table');
  const hasThird = isChanged && !isEdited;
  const verdict = isFailed
    ? 'No. The test fails.'
    : isEdited
      ? 'Can old rows be read?'
      : isUpdated
        ? 'Yes. Update and ship.'
        : isAsked
          ? 'Can old rows be read?'
          : reached('same')
            ? 'Same? Then ship.'
            : 'Are they the same?';
  return (
    <Film>
      <Part at={[isTaken ? 102 : 200, 116]} isShown={isTaken}>
        <Sheet
          size={[192, 216]}
          title={
            isInTable ? 'In your table' : hasNew ? 'Old snapshot' : 'Snapshot'
          }
        />
        {LINES.map(({ name, kind }, i) => (
          <Part key={name} at={[0, row(i)]}>
            <SchemaLine name={name} kind={kind} />
          </Part>
        ))}
        <Part at={isUpdated ? [0, row(2)] : [196, row(2)]} isShown={isUpdated}>
          <SchemaLine name="Who" kind="text" />
        </Part>
      </Part>
      <Part at={[isTaken ? 298 : 200, 116]}>
        <Sheet
          size={[192, 216]}
          title={hasNew ? 'New snapshot' : 'Your code'}
        />
        {LINES.map(({ name, kind }, i) => (
          <Part key={name} at={[0, row(i)]}>
            <SchemaLine
              name={name}
              kind={isEdited && i === 1 ? 'a number' : kind}
              isBroken={isEdited && i === 1}
            />
          </Part>
        ))}
        <Part at={[0, row(2)]} isShown={hasThird}>
          <SchemaLine name="Who" kind="text" isChanged={!isUpdated} />
        </Part>
      </Part>
      <Spotlight
        at={[298, 116]}
        size={[182, 206]}
        isShown={hasNew && !isCompared}
      />
      <Part at={[200, 276]} isShown={isCompared}>
        <Slab
          size={[388, 60]}
          fill={
            isFailed ? 'rose-soft' : isUpdated || isInTable ? 'leaf' : 'panel'
          }
          says={isInTable ? 'Checked once more' : verdict}
          textSize={20}
        />
      </Part>
      <Tick at={[374, 250]} isShown={isUpdated || isInTable} />
      <Cross at={[374, 250]} isShown={isFailed} />
    </Film>
  );
}
