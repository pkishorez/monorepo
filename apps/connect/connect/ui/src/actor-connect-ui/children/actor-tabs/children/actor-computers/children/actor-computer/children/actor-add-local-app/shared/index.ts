import type { InstanceOf } from '@kestack/kabuki/types';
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

export const foldersRead = ({ data }: Pick<Instance, 'data'>) => {
  const read = data.folders.value;
  if (read._tag === 'Pending') return { list: null, problem: null };
  return {
    list: read.value,
    problem:
      read._tag === 'Failure' && read.value === null
        ? read.error.message
        : null,
  };
};

export const appsFound = (seen: Pick<Instance, 'data'>) =>
  (foldersRead(seen).list?.folders ?? []).flatMap(({ path, kind }) =>
    kind._tag === 'App' ? [{ folder: path, ...kind.app }] : [],
  );
