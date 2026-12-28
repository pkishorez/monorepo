import { Schema } from 'effect';
import type { KeptFile } from '@kestack/connect-contracts/connect-ui/for-app-ui';
import { fileUrl } from '@kestack/connect-sdk/contract';
import { Download } from '@kestack/plugin-downloads';
import { AccountGroup } from '../../replica/index.ts';
import type { WantedFile } from '../../replica/index.ts';
import { appServer } from './connection.ts';
import type { Connections } from './connection.ts';
import {
  appsSeen,
  computersSeen,
  filesWanted,
  localAppsSeen,
} from './known.ts';
import type { Known } from './known.ts';

export const Downloads = Schema.Array(Download).annotate({
  examples: [
    [
      {
        id: 'account/ada/file/one',
        url: 'https://ada-macbook.test/apps/todos/files/a.mp4',
        title: 'A video',
        status: { _tag: 'Done', size: 3 },
      },
    ],
  ],
});

export type Downloads = typeof Downloads.Type;

interface Seen extends Known {
  readonly props: {
    readonly account: { readonly id: string };
    readonly connections: Connections;
  };
}

const filesFolder = (account: string) =>
  `${AccountGroup.path({ account })}/file/`;

export const isFileDownload = (
  account: string,
  { id }: { readonly id: string },
) => id.startsWith(filesFolder(account));

export const downloadName = (account: string, file: string) =>
  `${filesFolder(account)}${file}`;

export const isFilePath = (path: string) =>
  path.split('/').every((part) => part !== '' && part !== '.' && part !== '..');

export const fileAddress = (
  seen: Seen,
  { app, computerId, path }: WantedFile,
) => {
  const found =
    appsSeen(seen)?.now.find(({ id }) => id === app) ??
    localAppsSeen(seen)
      .filter(({ id }) => id === app)
      .map(({ id }) => ({ id, serverSha256: null }))[0];
  const computer = computersSeen(seen).find(
    (one) => one.computerId === computerId,
  );
  if (found === undefined || computer === undefined) return null;
  const server = appServer(seen.props.connections, computer, found);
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
  { app, downloads }: { readonly app: string; readonly downloads: Downloads },
): ReadonlyArray<KeptFile> =>
  filesWanted(seen)
    .filter((file) => file.app === app)
    .map((file) => ({
      computerId: file.computerId,
      path: file.path,
      status: fileStatus(
        downloads.find(
          ({ id }) => id === downloadName(seen.props.account.id, file.id),
        ),
        fileAddress(seen, file),
      ),
    }));
