import type { InstanceOf } from '@kestack/kabuki/types';
import type { Computer } from '../../../../replica/index.ts';
import {
  computersSeen,
  downloadName,
  fileAddress,
  filesForgotten,
  filesWanted,
  hasComputers,
} from '../../../shared/index.ts';
import type { Downloads } from '../../../shared/index.ts';
import type { FilesShape } from '../shape.ts';

type Instance = InstanceOf<typeof FilesShape>;

type Seen = Pick<Instance, 'model' | 'props'> & {
  readonly data?: Partial<Instance['data']>;
};

export const fetches = (seen: Seen) => {
  const { listed } = seen.model;
  if (listed === null) return [];
  return filesWanted(seen).flatMap((file) => {
    const url = fileAddress(seen, file);
    const name = downloadName(seen.props.account.id, file.id);
    const isDone = listed.some(
      ({ id, status }) => id === name && status._tag === 'Done',
    );
    return url === null || isDone
      ? []
      : [{ key: `${file.id} ${file.askedAt} ${url}`, name, url, file }];
  });
};

export const forgets = (seen: Seen) =>
  filesForgotten(seen).map((file) => ({
    key: `${file.id} ${file.askedAt}`,
    file,
  }));

export const everythingOn = (computers: ReadonlyArray<Computer>) =>
  JSON.stringify(
    computers
      .map(({ computerId, apps }) => [
        computerId,
        ...apps.map(({ id }) => id).sort(),
      ])
      .sort(),
  );

export const whatIsThere = (seen: Seen) =>
  hasComputers(seen) ? [everythingOn(computersSeen(seen))] : [];

export const told = (
  account: string,
  { listed, refused }: Instance['model'],
): Downloads => {
  const failed = Object.entries(refused).map(([file, { url, why }]) => ({
    id: downloadName(account, file),
    url,
    title: '',
    status: { _tag: 'Failed' as const, why },
  }));
  return [
    ...(listed ?? []).filter(({ id }) => !failed.some((one) => one.id === id)),
    ...failed,
  ];
};
