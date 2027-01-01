import type { FilmProps } from '../../../../../../../../../shared/big-picture/index.ts';
import {
  Film,
  Part,
  Slab,
  Words,
} from '../../../../../../../../../shared/film/index.ts';

const COLOURS = { old: 'honey', new: 'leaf', live: 'clay' } as const;
const ROWS = ['Buy milk', 'Book flights', 'Pack bags'] as const;

export function MigrationFilm({ reached }: FilmProps) {
  const hasNew = reached('version');
  const isLive = reached('switches');
  return (
    <Film>
      <Part at={[hasNew ? 82 : 160, 92]} isQuiet={isLive && !reached('before')}>
        <Slab size={[146, 172]} fill="panel" />
        <Words at={[0, -64]} size={17}>
          Version 1
        </Words>
        {ROWS.map((name, i) => (
          <Part key={name} at={[0, -26 + i * 42]}>
            <Slab size={[122, 34]} fill={COLOURS.old} says={name} />
          </Part>
        ))}
      </Part>
      <Part at={[238, 92]} isShown={hasNew}>
        <Slab size={[146, 172]} fill="panel" />
        <Words at={[0, -64]} size={17}>
          Version 2
        </Words>
      </Part>
      {ROWS.map((name, i) => {
        const isMade = reached(i === 0 ? 'becomes' : 'writes');
        return (
          <Part
            key={name}
            at={[isMade ? 238 : 82, 66 + i * 42]}
            isShown={isMade}
            after={i * 0.1}
          >
            <Slab size={[122, 34]} fill={COLOURS.new} says={name} />
          </Part>
        );
      })}
      <Part at={[isLive ? 238 : hasNew ? 82 : 160, 200]}>
        <Slab size={[84, 32]} fill={COLOURS.live} says="In use" />
      </Part>
    </Film>
  );
}
