import type { FilmProps } from '../../../../../../../../../shared/big-picture/index.ts';
import {
  Film,
  Part,
  Slab,
  Words,
} from '../../../../../../../../../shared/film/index.ts';

const FIELDS = ['Title', 'Done'] as const;

export function SnapshotFilm({ reached }: FilmProps) {
  const hasCode = reached('compares');
  const isStopped = reached('stops');
  return (
    <Film>
      <Part at={[hasCode ? 82 : 160, 90]}>
        <Slab size={[146, 164]} fill="panel" />
        <Words at={[0, -60]} size={17}>
          Snapshot
        </Words>
        {FIELDS.map((field, i) => (
          <Part key={field} at={[0, -20 + i * 44]}>
            <Slab size={[122, 36]} fill="honey" says={field} />
          </Part>
        ))}
      </Part>
      <Part at={[238, 90]} isShown={hasCode}>
        <Slab size={[146, 164]} fill="panel" />
        <Words at={[0, -60]} size={17}>
          Your code
        </Words>
        <Part at={[0, -20]} isShown={reached('code')}>
          <Slab size={[122, 36]} fill="honey" says="Title" />
        </Part>
        <Part at={[0, 24]} isShown={reached('code')} after={0.1}>
          <Slab
            size={[122, 36]}
            fill="card"
            edge={isStopped ? 'var(--rose)' : 'var(--line)'}
            says="Missing"
          />
        </Part>
      </Part>
      <Part at={[160, 198]} isShown={isStopped}>
        <Slab
          size={[302, 36]}
          fill="rose-soft"
          says="Stopped. Nothing is changed."
          textSize={17}
        />
      </Part>
    </Film>
  );
}
