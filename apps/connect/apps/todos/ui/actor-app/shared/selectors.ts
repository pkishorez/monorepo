import type { CheckedAbout } from '@kestack/connect-contracts/compatibility';
import type { InstanceOf } from '@kestack/kabuki/types';
import type { AppShape } from '../shape.ts';

type Data = InstanceOf<typeof AppShape>['data'];
type Read = Data['connectUi']['value'] | Data['todosServer']['value'];

interface Seen {
  readonly data?: {
    readonly connectUi?: { readonly value: Data['connectUi']['value'] };
    readonly todosServer?: { readonly value: Data['todosServer']['value'] };
  };
}

const statusOf = (read: Read | undefined) => read?._tag ?? 'Pending';

const aboutOf = <Value>(
  read:
    | { readonly _tag: 'Pending' }
    | { readonly _tag: string; readonly value?: Value }
    | undefined,
) => (read !== undefined && 'value' in read ? (read.value ?? null) : null);

export interface Part {
  readonly name: string;
  readonly status: ReturnType<typeof statusOf>;
  readonly description: string | undefined;
  readonly provider: CheckedAbout | null;
}

export const partsOf = ({ data }: Seen): ReadonlyArray<Part> => {
  const connectUi = aboutOf(data?.connectUi?.value);
  const todosServer = aboutOf(data?.todosServer?.value);
  return [
    {
      name: 'Connect UI',
      status: statusOf(data?.connectUi?.value),
      description: connectUi?.description,
      provider: connectUi,
    },
    {
      name: 'Todos server',
      status: statusOf(data?.todosServer?.value),
      description: todosServer?.description,
      provider: null,
    },
  ];
};

export const awayOf = (seen: Seen) =>
  partsOf(seen).flatMap(({ name, status }) =>
    status === 'Failure' ? [name] : [],
  );

export const outdatedBy = (seen: Seen) =>
  partsOf(seen).flatMap(({ name, provider }) =>
    provider?.compatibility === 'caller-too-old' ? [name] : [],
  );

export const isAllReached = (seen: Seen) =>
  partsOf(seen).every(({ status }) => status === 'Success');
