import { Schema } from 'effect';
import { Download } from '@kestack/plugin-downloads';
import type { KeptFile } from '@kestack/connect-contracts/cloud-ui/for-app-ui';
import { fileUrl } from '@kestack/connect-sdk/contract';
import type { WantedFile } from '../../replica/index.ts';
import { appServer } from './connection.ts';
import type { Connections } from './connection.ts';
import { computersSeen, filesWanted, releasesSeen } from './known.ts';
import type { Known } from './known.ts';

export const Downloads = Schema.Array(Download).annotate({
  examples: [
    [
      {
        id: 'file:ada:one',
        url: 'https://ada-macbook.test/apps/todos/files/a.mp4',
        title: 'A video',
        status: { _tag: 'Done', size: 3 },
      },
    ],
  ],
});

export type Downloads = typeof Downloads.Type;

interface Seen extends Known {
  readonly props: { readonly connections: Connections };
}

export const downloadPrefix = (account: string) =>
  `file:${encodeURIComponent(account)}:`;

export const downloadName = (account: string, file: string) =>
  `${downloadPrefix(account)}${file}`;

export const isFilePath = (path: string) =>
  path.split('/').every((part) => part !== '' && part !== '.' && part !== '..');

export const fileAddress = (
  seen: Seen,
  { app, computerId, path }: WantedFile,
) => {
  const version = releasesSeen(seen)?.yours.apps[app];
  const computer = computersSeen(seen).find(
    (one) => one.computerId === computerId,
  );
  if (version === undefined || computer === undefined) return null;
  const server = appServer(seen.props.connections, computer, {
    id: app,
    version,
  });
  return server === null ? null : fileUrl(server, path);
};

const fileStatus = (
  download: Download | undefined,
  address: string | null,
): KeptFile['status'] => {
  const status = download?.status;
  switch (status?._tag) {
    case 'Done':
      return { _tag: 'Kept', size: status.size };
    case 'Downloading':
      return address === null ? { _tag: 'Waiting' } : status;
    case 'Failed':
      return address === null || download?.url !== address
        ? { _tag: 'Waiting' }
        : status;
    default:
      return { _tag: 'Waiting' };
  }
};

export const keptFiles = (
  seen: Seen,
  {
    account,
    app,
    downloads,
  }: {
    readonly account: string;
    readonly app: string;
    readonly downloads: Downloads;
  },
): ReadonlyArray<KeptFile> =>
  (filesWanted(seen) ?? [])
    .filter((file) => file.app === app)
    .map((file) => ({
      computerId: file.computerId,
      path: file.path,
      title: file.title,
      status: fileStatus(
        downloads.find(({ id }) => id === downloadName(account, file.id)),
        fileAddress(seen, file),
      ),
    }));
