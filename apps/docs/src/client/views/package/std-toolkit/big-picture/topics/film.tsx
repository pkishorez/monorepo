import type { FilmProps } from '../../../../shared/big-picture/index.ts';
import {
  Cells,
  Drum,
  Film,
  Line,
  Part,
  Sheet,
  Slab,
  Words,
} from '../../../../shared/film/index.ts';

const COLOURS = { toolkit: 'clay', task: 'honey', day: 'ice' } as const;
const APP = 44;
const TOOLKIT = 160;
const DATABASE = 276;

export function StdToolkitFilm({ reached }: FilmProps) {
  const hasDatabase = reached('database');
  const isBetween = reached('between');
  const isSaved = reached('saves');
  const hasGrown = reached('grow');
  const task = (
    <Cells
      cells={[
        { says: 'Buy milk', width: 92, fill: COLOURS.task },
        ...(hasGrown ? [{ says: 'Today', width: 66, fill: COLOURS.day }] : []),
      ]}
      height={36}
    />
  );
  return (
    <Film>
      <Line from={[90, 82]} to={[90, 130]} isShown={isBetween} />
      <Line from={[90, 190]} to={[90, 240]} isShown={isBetween} />
      <Part at={[200, APP]}>
        <Sheet size={[384, 72]} />
        <Words at={[-172, 0]} align="start" size={18}>
          Your app
        </Words>
      </Part>
      <Part at={[200, DATABASE]} isShown={hasDatabase}>
        <Drum size={[384, 84]} />
        <Words at={[-172, 8]} align="start" size={18}>
          Database
        </Words>
      </Part>
      <Part at={[200, DATABASE]} isShown={reached('keep') && !hasDatabase}>
        <Slab
          size={[384, 72]}
          fill="none"
          isDashed
          edge="var(--muted-foreground)"
          says="Where?"
          textSize={18}
        />
      </Part>
      <Part at={[200, TOOLKIT]} isShown={isBetween}>
        <Slab size={[384, 60]} fill={COLOURS.toolkit} />
        <Words at={[-172, 0]} align="start" size={18} ink="var(--on-colour)">
          std-toolkit
        </Words>
      </Part>
      <Part at={[296, TOOLKIT]} isShown={reached('describe')} after={0.1}>
        <Slab size={[168, 38]} fill="card" says="Task: title, day" />
      </Part>
      <Part at={[296, isSaved ? DATABASE + 8 : APP]} isShown={reached('tasks')}>
        {task}
      </Part>
      <Part
        at={[296, reached('finds') ? APP : DATABASE + 8]}
        isShown={reached('finds')}
      >
        {task}
      </Part>
    </Film>
  );
}
