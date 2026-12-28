import type { InstanceOf } from '@kestack/kabuki/types';
import { foldersRead } from '../../../../../shared/index.ts';
import type { AddLocalAppShape } from '../shape.ts';

type Instance = InstanceOf<typeof AddLocalAppShape>;

type Naming = Extract<Instance['state'], { readonly _tag: 'Naming' }>;

export const newApp = ({
  found: { folder, id, icon, description, name },
  name: typed,
}: Pick<Naming, 'found' | 'name'>) => ({
  folder,
  app: {
    id,
    name: typed.trim() === '' ? name : typed.trim(),
    icon,
    description,
  },
});

export const appsFound = (seen: Pick<Instance, 'data'>) =>
  (foldersRead(seen).list?.folders ?? []).flatMap(({ path, kind }) =>
    kind._tag === 'App' ? [{ folder: path, ...kind.app }] : [],
  );
