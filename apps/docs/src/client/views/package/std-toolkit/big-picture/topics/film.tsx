import type { FilmProps } from '../../../../shared/big-picture/index.ts';
import {
  Film,
  Line,
  Part,
  Slab,
  Tick,
  Words,
} from '../../../../shared/film/index.ts';

const COLOURS = { toolkit: 'clay', task: 'honey', added: 'leaf' } as const;
const LAYERS = [
  { name: 'Your app', y: 36, fill: 'panel' },
  { name: 'std-toolkit', y: 110, fill: COLOURS.toolkit },
  { name: 'Database', y: 184, fill: 'panel' },
] as const;

export function StdToolkitFilm({ reached }: FilmProps) {
  const isSaved = reached('talks');
  return (
    <Film>
      <Line from={[160, 62]} to={[160, 88]} isShown={reached('between')} />
      <Line from={[160, 132]} to={[160, 158]} isShown={reached('between')} />
      {LAYERS.map(({ name, y, fill }) => (
        <Part
          key={name}
          at={[160, y]}
          isShown={name !== 'std-toolkit' || reached('between')}
        >
          <Slab size={[296, 48]} fill={fill} />
          <Words
            at={[-132, 0]}
            align="start"
            ink={fill === 'panel' ? 'var(--foreground)' : 'var(--on-colour)'}
          >
            {name}
          </Words>
        </Part>
      ))}
      <Part at={[254, isSaved ? 184 : 36]} isShown={reached('describe')}>
        <Slab
          size={[84, 30]}
          fill={COLOURS.task}
          says="Buy milk"
          textSize={14}
        />
      </Part>
      <Part at={[176, 184]} isShown={reached('grow')}>
        <Slab size={[58, 30]} fill={COLOURS.added} says="Today" textSize={14} />
      </Part>
      <Tick at={[280, 110]} isShown={reached('checks')} />
    </Film>
  );
}
