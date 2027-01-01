import type { FilmProps } from '../../../../../../../../../shared/big-picture/index.ts';
import {
  Arrow,
  Film,
  Part,
  Slab,
  Words,
} from '../../../../../../../../../shared/film/index.ts';

const COLOURS = { task: 'honey', added: 'leaf' } as const;

export function EvolutionFilm({ reached }: FilmProps) {
  const isNew = reached('version');
  const isRead = reached('read');
  return (
    <Film>
      <Part at={[isNew ? 82 : 160, 64]} isQuiet={reached('stay')}>
        <Slab size={[140, 104]} fill="panel" />
        <Words at={[0, -32]} size={17}>
          Task 1
        </Words>
        <Part at={[0, 2]}>
          <Slab
            size={[116, 28]}
            fill={COLOURS.task}
            says="Title"
            textSize={15}
          />
        </Part>
      </Part>
      <Part at={[238, 64]} isShown={isNew} isQuiet={reached('stay')}>
        <Slab size={[140, 104]} fill="panel" />
        <Words at={[0, -32]} size={17}>
          Task 2
        </Words>
        <Part at={[0, 2]}>
          <Slab
            size={[116, 28]}
            fill={COLOURS.task}
            says="Title"
            textSize={15}
          />
        </Part>
        <Part at={[0, 34]}>
          <Slab
            size={[116, 28]}
            fill={COLOURS.added}
            says="Due"
            textSize={15}
          />
        </Part>
      </Part>
      <Arrow
        from={[140, 64]}
        to={[172, 64]}
        isShown={reached('how') && !reached('stay')}
      />
      <Part at={[82, 160]} isShown={reached('stay')}>
        <Slab
          size={[140, 40]}
          fill={COLOURS.task}
          says="Buy milk"
          textSize={17}
        />
      </Part>
      <Part at={[isRead ? 238 : 82, 160]} isShown={isRead}>
        <Slab
          size={[140, 40]}
          fill={COLOURS.task}
          says="Buy milk"
          textSize={17}
        />
      </Part>
      <Part at={[238, 200]} isShown={reached('shape')}>
        <Slab
          size={[140, 32]}
          fill={COLOURS.added}
          says="Due: none"
          textSize={15}
        />
      </Part>
    </Film>
  );
}
