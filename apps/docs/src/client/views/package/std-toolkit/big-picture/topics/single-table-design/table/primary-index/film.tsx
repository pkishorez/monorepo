import type { FilmProps } from '../../../../../../../shared/big-picture/index.ts';
import {
  Ask,
  Film,
  Part,
  Spotlight,
  Words,
} from '../../../../../../../shared/film/index.ts';
import { IndexKeys, IndexRows } from '../shared/index.ts';

export function PrimaryIndexFilm({ reached }: FilmProps) {
  const isAsked = reached('ask');
  const isFound = reached('found');
  const isOne = reached('three');
  const isStraight = reached('straight');
  return (
    <Film>
      <IndexRows
        columns={['project', 'id', 'title', 'day']}
        ids="1324"
        isQuiet={({ id, project }) =>
          isStraight ? id !== '3' : isFound && project !== 'Trip'
        }
      />
      <IndexKeys sort="id" />
      <Part at={[296, 24]} isShown={!isAsked}>
        <Words size={18}>Primary index</Words>
      </Part>
      <Part at={[296, 22]} isShown={isAsked && !isOne}>
        <Ask says="The tasks in Trip?" width={168} />
      </Part>
      <Part at={[296, 22]} isShown={isOne}>
        <Ask says="Task 3 in Trip?" width={150} />
      </Part>
      <Spotlight
        at={[200, isStraight ? 148 : 124]}
        size={[372, isStraight ? 40 : 90]}
        isShown={isFound}
      />
    </Film>
  );
}
