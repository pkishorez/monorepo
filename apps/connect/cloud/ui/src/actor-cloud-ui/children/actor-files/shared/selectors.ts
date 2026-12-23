import type { InstanceOf } from '@kestack/kabuki/types';
import {
  downloadName,
  downloadPrefix,
  fileAddress,
  filesWanted,
} from '../../../shared/index.ts';
import type { Downloads } from '../../../shared/index.ts';
import type { FilesShape } from '../shape.ts';

type Instance = InstanceOf<typeof FilesShape>;

type Seen = Pick<Instance, 'model' | 'props'> & {
  readonly data?: Partial<Instance['data']>;
};

export const fetches = (seen: Seen) => {
  const { model, props } = seen;
  const { listed } = model;
  if (listed === null) return [];
  return (filesWanted(seen) ?? []).flatMap((file) => {
    const url = fileAddress(seen, file);
    const name = downloadName(props.account.id, file.id);
    const isDone = listed.some(
      ({ id, status }) => id === name && status._tag === 'Done',
    );
    return url === null || isDone
      ? []
      : [{ key: `${file.id} ${file.askedAt} ${url}`, name, url, file }];
  });
};

export const unwanted = (seen: Seen) => {
  const { model, props } = seen;
  const files = filesWanted(seen);
  if (files === null) return [];
  const names = new Set(
    files.map((file) => downloadName(props.account.id, file.id)),
  );
  return (model.listed ?? [])
    .map(({ id }) => id)
    .filter((id) => !names.has(id));
};

export const told = (
  { listed, refused }: Instance['model'],
  account: string,
): Downloads => [
  ...(listed ?? []).filter(
    ({ id }) => refused[id.slice(downloadPrefix(account).length)] === undefined,
  ),
  ...Object.entries(refused).map(([file, { url, why }]) => ({
    id: downloadName(account, file),
    url,
    title: '',
    status: { _tag: 'Failed' as const, why },
  })),
];
