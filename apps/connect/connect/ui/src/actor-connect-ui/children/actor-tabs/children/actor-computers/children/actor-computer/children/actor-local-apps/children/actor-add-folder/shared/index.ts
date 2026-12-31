import type { InstanceOf } from '@kestack/kabuki/types';
import { foldersRead } from '../../../../../../../shared/index.ts';
import type { AddFolderShape } from '../shape.ts';

export const appsFound = (
  seen: Pick<InstanceOf<typeof AddFolderShape>, 'data'>,
) =>
  (foldersRead(seen).list?.folders ?? []).flatMap(({ path, kind }) => {
    if (kind._tag !== 'App') return [];
    const { id, name, icon, description } = kind.app;
    return [{ folder: path, app: { id, name, icon, description } }];
  });
