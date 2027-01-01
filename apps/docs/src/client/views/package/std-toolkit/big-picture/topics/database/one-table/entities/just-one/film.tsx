import type { FilmProps } from '../../../../../../../../shared/big-picture/index.ts';
import {
  Film,
  Line,
  Part,
  Slab,
} from '../../../../../../../../shared/film/index.ts';

const COLOURS = { thing: 'honey', question: 'plum' } as const;

export function JustOneFilm({ reached }: FilmProps) {
  const isAsked = reached('ask');
  return (
    <Film>
      <Line from={[128, 90]} to={[176, 90]} isShown={isAsked} />
      <Part at={[isAsked ? 70 : 100, 90]} isShown={isAsked}>
        <Slab size={[112, 40]} fill={COLOURS.question} says="Settings?" />
      </Part>
      <Part at={[isAsked ? 242 : 160, 90]} isShown={reached('once')}>
        <Slab
          size={[128, 96]}
          fill={COLOURS.thing}
          says="Settings"
          textSize={20}
        />
      </Part>
    </Film>
  );
}
