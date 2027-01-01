import type { FilmProps } from '../../../../../../../../shared/big-picture/index.ts';
import {
  Film,
  Part,
  Slab,
  Words,
} from '../../../../../../../../shared/film/index.ts';

const COLOURS = { old: 'sky', new: 'clay', evolution: 'plum' } as const;
const OLD = 62;
const NEW = 258;

export function EvolutionFilm({ reached }: FilmProps) {
  const isNew = reached('shape');
  return (
    <Film>
      <Part at={[NEW, 90]} isShown={reached('read')}>
        <Slab size={[120, 172]} fill="card" />
        <Words at={[0, -66]}>Your app</Words>
      </Part>
      <Part at={[OLD, 78]} isShown={reached('old')}>
        <Slab size={[100, 32]} fill={COLOURS.old} says="Buy milk" />
      </Part>
      <Part at={[isNew ? NEW : 160, isNew ? 116 : 78]} isShown={isNew}>
        <Slab size={[100, 32]} fill={`${COLOURS.new}-soft`} says="Not done" />
      </Part>
      <Part at={[isNew ? NEW : OLD, 78]} isShown={isNew}>
        <Slab size={[100, 32]} fill={COLOURS.new} says="Buy milk" />
      </Part>
      <Part at={[160, 78]}>
        <Slab size={[84, 56]} fill={COLOURS.evolution} says="Evolution" />
      </Part>
    </Film>
  );
}
