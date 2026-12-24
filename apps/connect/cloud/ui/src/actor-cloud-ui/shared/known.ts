import type { ReplicaResult } from '@kestack/replica-toolkit';
import type { Computer, Releases, WantedFile } from '../../replica/index.ts';

type Read<A> = ReplicaResult<A, { readonly message: string }>;

type Computers = Read<{ readonly computers: ReadonlyArray<Computer> }>;

export interface Known {
  readonly data?: {
    readonly computers?: { readonly value: Computers };
    readonly releases?: { readonly value: Read<Releases> };
    readonly files?: { readonly value: Read<ReadonlyArray<WantedFile>> };
  };
}

const PENDING = { _tag: 'Pending' } as const;

const computersRead = ({ data }: Known) => data?.computers?.value ?? PENDING;

const releasesRead = ({ data }: Known) => data?.releases?.value ?? PENDING;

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
  releasesRead(known),
];

export const releasesSeen = (known: Known) => {
  const read = releasesRead(known);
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
