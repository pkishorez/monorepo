import type { FilmProps } from '../../../../../../shared/big-picture/index.ts';
import {
  Cross,
  Film,
  Part,
  Shake,
  Sheet,
  Slab,
  Words,
} from '../../../../../../shared/film/index.ts';

const ROWS = ['Buy milk', 'Book flights', 'Pack bags'] as const;
const row = (i: number) => 92 + i * 52;

export function PersistentOrDisposableFilm({ reached }: FilmProps) {
  const isRefused = reached('refused');
  const isEmpty = reached('emptied') && !reached('again');
  const isFilled = reached('again');
  return (
    <Film>
      <Part at={[102, 130]} isQuiet={!reached('persistent')}>
        <Sheet size={[190, 232]} title="Persistent" />
      </Part>
      <Part at={[298, 130]} isQuiet={!reached('disposable')}>
        <Sheet size={[190, 232]} title="Disposable" />
      </Part>
      {ROWS.map((name, i) => (
        <g key={name}>
          <Part at={[102, row(i)]} isQuiet={!reached('persistent')}>
            <Slab size={[166, 42]} fill="honey" says={name} textSize={17} />
          </Part>
          <Part
            at={[298, row(i)]}
            isShown={!isEmpty && !isFilled}
            isQuiet={!reached('disposable')}
            after={i * 0.08}
          >
            <Slab size={[166, 42]} fill="honey" says={name} textSize={17} />
          </Part>
          <Part
            at={isFilled ? [298, row(i)] : [102, row(i)]}
            isShown={isFilled}
            after={i * 0.12}
          >
            <Slab size={[166, 42]} fill="honey" says={name} textSize={17} />
          </Part>
        </g>
      ))}
      <Part at={[102, 284]} isShown={isRefused}>
        <Shake when={isRefused} after={0.3}>
          <Slab
            size={[190, 52]}
            fill="rose-soft"
            says="Change refused"
            textSize={18}
          />
        </Shake>
      </Part>
      <Cross at={[188, 262]} isShown={isRefused} />
      <Part at={[298, 284]} isShown={isEmpty || isFilled}>
        <Words size={18}>{isFilled ? 'Filled again' : 'Emptied'}</Words>
      </Part>
    </Film>
  );
}
