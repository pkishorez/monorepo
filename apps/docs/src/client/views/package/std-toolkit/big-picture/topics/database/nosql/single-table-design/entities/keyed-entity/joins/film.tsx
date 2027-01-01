import type { FilmProps } from '../../../../../../../../../../shared/big-picture/index.ts';
import {
  Arrow,
  Film,
  Part,
  Slab,
  Words,
} from '../../../../../../../../../../shared/film/index.ts';

const COLOURS = { task: 'honey', project: 'leaf' } as const;

export function JoinsFilm({ reached }: FilmProps) {
  const isCopied = reached('copy');
  return (
    <Film>
      <Part at={[160, 52]}>
        <Slab size={[280, 56]} fill={COLOURS.task} />
        <Words at={[-120, 0]} align="start" size={18} ink="var(--on-colour)">
          Book flights
        </Words>
      </Part>
      <Part at={[160, 168]} isShown={reached('project')}>
        <Slab
          size={[280, 56]}
          fill={COLOURS.project}
          says="Summer trip"
          textSize={18}
        />
      </Part>
      <Arrow
        from={[160, 86]}
        to={[160, 134]}
        isShown={reached('ask') && !isCopied}
      />
      <Part at={isCopied ? [238, 52] : [160, 168]} isShown={isCopied}>
        <Slab
          size={[106, 36]}
          fill={COLOURS.project}
          says="Summer trip"
          textSize={15}
        />
      </Part>
    </Film>
  );
}
