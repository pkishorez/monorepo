import type { FilmProps } from '../../../../../../../shared/big-picture/index.ts';
import {
  Cells,
  Cross,
  Film,
  Part,
  Shake,
  Sheet,
  Slab,
  Spotlight,
} from '../../../../../../../shared/film/index.ts';

const COLOURS = { task: 'honey', note: 'ice', app: 'clay' } as const;
const OLD = [
  { task: 'Book flights', note: 'Ask Maya' },
  { task: 'Pack bags', note: 'Passport' },
  { task: 'Buy milk', note: '2 litres' },
] as const;
const NEW = [
  { name: 'Book flights', fill: COLOURS.task, from: 0, to: 0 },
  { name: 'Ask Maya', fill: COLOURS.note, from: 0, to: 3 },
  { name: 'Pack bags', fill: COLOURS.task, from: 1, to: 1 },
  { name: 'Passport', fill: COLOURS.note, from: 1, to: 4 },
  { name: 'Buy milk', fill: COLOURS.task, from: 2, to: 2 },
  { name: '2 litres', fill: COLOURS.note, from: 2, to: 5 },
] as const;
const row = (i: number) => 53 + i * 32;

export function ExplicitFilm({ reached }: FilmProps) {
  const isSplit = reached('own');
  const hasNotes = reached('notes');
  const isAbsent = reached('absent') && !reached('version');
  const isAside = reached('absent');
  const hasNew = reached('version');
  const isWritten = reached('writes');
  const isWrong = reached('wrong') && !reached('every');
  const isLive = reached('switches');
  return (
    <Film>
      <Part at={[hasNew ? 298 : 200, 120]} isShown={hasNew}>
        <Sheet size={[192, 228]} title="Version 2" />
      </Part>
      <Part at={[isAside ? 102 : 200, 120]} isQuiet={isLive}>
        <Sheet size={[192, 228]} title={hasNew ? 'Version 1' : 'Your table'} />
        {OLD.map(({ task, note }, i) => (
          <Part key={task} at={[0, row(i) - 120]}>
            <Cells
              cells={[
                { says: task, width: 98, fill: COLOURS.task },
                {
                  says: note,
                  width: 74,
                  fill: hasNotes ? COLOURS.note : COLOURS.task,
                },
              ]}
              height={28}
              textSize={14}
            />
          </Part>
        ))}
      </Part>
      <Spotlight
        at={[251, row(1)]}
        size={[74, 92]}
        isShown={isSplit && !isAside}
      />
      {OLD.map(({ note }) => note).map((name, i) => (
        <Part key={name} at={[298, row(3 + i)]} isShown={isAbsent}>
          <Shake when={isAbsent} after={0.3}>
            <Slab
              size={[168, 28]}
              fill="rose-soft"
              isDashed
              edge="var(--rose)"
              says={`${name}?`}
            />
          </Shake>
        </Part>
      ))}
      <Cross at={[382, row(3) - 16]} isShown={isAbsent} />
      {NEW.map(({ name, fill, from, to }, i) => {
        const isMade = from === 0 ? reached('becomes') : isWritten;
        const isHalf = isWrong && from === 2;
        return (
          <Part
            key={name}
            at={
              isMade && !isHalf
                ? [298, row(to)]
                : [fill === 'ice' ? 158 : 72, row(from)]
            }
            isShown={isMade && !isHalf}
            isQuiet={isWrong}
            after={isMade ? i * 0.12 : 0}
          >
            <Shake when={isWrong}>
              <Slab size={[168, 28]} fill={fill} says={name} textSize={16} />
            </Shake>
          </Part>
        );
      })}
      <Part at={[isLive ? 298 : hasNew ? 102 : 200, 276]} isShown={hasNew}>
        <path d="M-12 -28L0 -40L12 -28Z" fill="var(--clay)" />
        <Slab
          size={[132, 56]}
          fill={COLOURS.app}
          says="Your app"
          textSize={19}
        />
      </Part>
      <Cross at={[386, 18]} isShown={isWrong} />
    </Film>
  );
}
