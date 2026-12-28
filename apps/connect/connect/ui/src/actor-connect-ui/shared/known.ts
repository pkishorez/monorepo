import type { ReplicaResult } from '@kestack/replica-toolkit';
import type {
  Apps,
  Computer,
  LocalInfo,
  Release,
  WantedFile,
} from '../../replica/index.ts';

type Read<A> = ReplicaResult<A, { readonly message: string }>;

type Computers = Read<{ readonly computers: ReadonlyArray<Computer> }>;

export interface Known {
  readonly data?: {
    readonly computers?: { readonly value: Computers };
    readonly apps?: { readonly value: Read<Apps> };
    readonly news?: { readonly value: Read<Release> };
    readonly files?: { readonly value: Read<ReadonlyArray<WantedFile>> };
  };
}

const PENDING = { _tag: 'Pending' } as const;

const computersRead = ({ data }: Known) => data?.computers?.value ?? PENDING;

export const appsRead = ({ data }: Known) => data?.apps?.value ?? PENDING;

const filesAsked = ({ data }: Known): ReadonlyArray<WantedFile> => {
  const read = data?.files?.value ?? PENDING;
  return read._tag === 'Pending' ? [] : (read.value ?? []);
};

export const filesWanted = (known: Known) =>
  filesAsked(known).filter(({ forgotten }) => forgotten !== true);

export const filesForgotten = (known: Known) =>
  filesAsked(known).filter(({ forgotten }) => forgotten === true);

export const cloudReads = (known: Known) => [
  computersRead(known),
  appsRead(known),
];

export const appsSeen = (known: Known) => {
  const read = appsRead(known);
  return read._tag === 'Pending' ? null : read.value;
};

export const newsRead = ({ data }: Known) => data?.news?.value ?? PENDING;

export const newsSeen = (known: Known) => {
  const read = newsRead(known);
  return read._tag === 'Pending' ? null : read.value;
};

export const hasComputers = (known: Known) => {
  const read = computersRead(known);
  return read._tag !== 'Pending' && read.value !== null;
};

export const computersSeen = (known: Known): ReadonlyArray<Computer> => {
  const read = computersRead(known);
  return read._tag === 'Pending'
    ? []
    : [...(read.value?.computers ?? [])].sort((one, other) =>
        one.name.localeCompare(other.name),
      );
};

export interface LocalAppSeen extends LocalInfo {
  readonly computerId: string;
  readonly package: string;
  readonly isRunning: boolean;
}

export const localAppsSeen = (known: Known): ReadonlyArray<LocalAppSeen> =>
  computersSeen(known).flatMap(({ computerId, apps }) =>
    apps.flatMap(({ id, state, local }) =>
      local === null
        ? []
        : [
            {
              ...local,
              id,
              package: local.id,
              computerId,
              isRunning: state === 'Running',
            },
          ],
    ),
  );
