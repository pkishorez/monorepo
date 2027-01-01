import type { InstanceOf } from '@kestack/kabuki/types';
import type { NewLocalApp } from '../../../../../../../../../../replica/index.ts';
import type { AddSeen } from '../../../../../../../shared/index.ts';
import { appState } from '../../../shared/index.ts';
import type { LocalAppsShape } from '../shape.ts';
import { foldersAdded } from './folders-added.ts';

type Self = Pick<InstanceOf<typeof LocalAppsShape>, 'data' | 'props'>;

export interface Waiting {
  readonly folder: string;
  readonly name: string;
  readonly icon: string | null;
  readonly line: string;
  readonly verb: 'Add' | 'Start';
  readonly adds: typeof NewLocalApp.Type | null;
}

export const appsHere = ({ props: { connections, computer } }: Self) =>
  computer.apps.flatMap(({ id, state, local }) =>
    local === null || state !== 'Running'
      ? []
      : [
          {
            id,
            name: local.name,
            icon: local.icon,
            description: local.description,
            state: appState(connections, computer, id),
            update: null,
          },
        ],
  );

const stopped = ({ computer }: Self['props']): ReadonlyArray<Waiting> =>
  computer.apps.flatMap(({ state, local }) => {
    if (local === null || state === 'Running') return [];
    const { folder, id, name, icon, description } = local;
    return [
      {
        folder,
        name,
        icon,
        line: 'Stopped',
        verb: 'Start',
        adds: { folder, app: { id, name, icon, description } },
      },
    ];
  });

const notAdded = ({ data, props }: Self): ReadonlyArray<Waiting> => {
  const read = data.made.value;
  const made = read._tag === 'Pending' ? [] : (read.value?.made ?? []);
  const added = foldersAdded(props).map(({ folder }) => folder);
  return made
    .filter(({ path }) => !added.includes(path))
    .map(({ name, path: folder, kind }) => {
      if (kind._tag !== 'App')
        return {
          folder,
          name,
          icon: null,
          line: kind._tag === 'Unready' ? kind.missing : 'No App in it yet',
          verb: 'Add',
          adds: null,
        };
      const { id, icon, description } = kind.app;
      return {
        folder,
        name: kind.app.name,
        icon,
        line: 'Not added',
        verb: 'Add',
        adds: { folder, app: { id, name: kind.app.name, icon, description } },
      };
    });
};

const beingAdded = (
  { props: { computer } }: Self,
  adds: ReadonlyArray<AddSeen>,
): ReadonlyArray<Waiting> => {
  const added = foldersAdded({ computer }).map(({ folder }) => folder);
  return adds.flatMap(({ folder, name, icon }) =>
    folder === null || added.includes(folder)
      ? []
      : [
          {
            folder,
            name,
            icon,
            line: 'Not added yet',
            verb: 'Add',
            adds: null,
          },
        ],
  );
};

export const appsWaiting = (self: Self, adds: ReadonlyArray<AddSeen>) => {
  const coming = beingAdded(self, adds);
  return [
    ...stopped(self.props),
    ...coming,
    ...notAdded(self).filter(
      ({ folder }) => !coming.some((one) => one.folder === folder),
    ),
  ];
};
