import type { FilmProps } from '../../../../../../shared/big-picture/index.ts';
import { Film, Spotlight } from '../../../../../../shared/film/index.ts';
import { IndexKeys, IndexRows } from './shared/index.ts';

export function TableFilm({ reached }: FilmProps) {
  const shown = {
    title: reached('title'),
    project: reached('project'),
    day: reached('day'),
    id: reached('id'),
  };
  const hasPartition = reached('partition');
  const hasSort = reached('sort');
  const isGrouped = reached('trip');
  const isOrdered = reached('order');
  const isHome = reached('home');
  return (
    <Film>
      <IndexRows
        columns={
          hasPartition
            ? ['project', 'id', 'title', 'day']
            : ['id', 'title', 'project', 'day']
        }
        ids={isOrdered ? '1324' : isGrouped ? '3142' : '3412'}
        first={isGrouped ? 2 : 0}
        isShown={(field) => shown[field]}
      />
      <IndexKeys
        sort="id"
        isShown={reached('keys')}
        hasPartition={hasPartition}
        hasSort={hasSort}
      />
      <Spotlight
        at={[200, isHome ? 238 : 124]}
        size={[372, 90]}
        isShown={isGrouped && !hasSort}
      />
      <Spotlight at={[98, 180]} size={[160, 248]} isShown={reached('index')} />
    </Film>
  );
}
