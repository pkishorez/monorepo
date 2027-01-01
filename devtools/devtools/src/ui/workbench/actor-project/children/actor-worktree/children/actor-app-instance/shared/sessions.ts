import { isWithin, SESSION_KINDS } from '@kestack/devtools-kabuki/devtools';
import type { KabukiSessionSummary } from '@kestack/devtools-kabuki/devtools';
import {
  sessionsIn,
  sessionsRead,
} from '../../../../../../../replica/index.js';
import type { SeenSessions } from '../../../../../../../replica/index.js';
import type { WorkbenchInstance } from '../../../../../../replica/index.js';

export interface InstanceSession {
  readonly name: string;
  readonly title: string;
  readonly kind: KabukiSessionSummary['kind'];
  readonly status: KabukiSessionSummary['status'];
  readonly caption: string;
  readonly label: string;
}

const upperFirst = (text: string) =>
  `${text.charAt(0).toUpperCase()}${text.slice(1)}`;

export const sessionsWithin = (
  self: SeenSessions,
  { placeName }: Pick<WorkbenchInstance, 'placeName'>,
): ReadonlyArray<InstanceSession> =>
  placeName === null
    ? []
    : sessionsIn(sessionsRead(self))
        .filter(({ name }) => isWithin(name, placeName))
        .toSorted((one, other) => one.connectedAt - other.connectedAt)
        .map(({ name, kind, status }) => {
          const title = name.replace(`.${placeName}`, '');
          const said = SESSION_KINDS[kind];
          return {
            name,
            title,
            kind,
            status,
            caption:
              status === 'Connected'
                ? upperFirst(said)
                : `${upperFirst(said)} · Reconnecting…`,
            label: `Flows of ${title}, ${said}, ${status.toLowerCase()}`,
          };
        });
