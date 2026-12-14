import { Effect, Stream } from 'effect';
import {
  type FileAsked,
  type FileNotFound,
  FilesRpc,
  HostRefused,
} from '@kestack/connect-host-contract';
import type { LinkAsked } from '@kestack/connect-plugin-contract/shared';
import type { Refused } from '../../cloud/contract/index.ts';
import { yours } from './computers.ts';
import type { Hosting } from './host.ts';

const fromCloud = (error: FileNotFound | Refused | HostRefused) =>
  error._tag === 'Refused' ? new HostRefused({ why: error.reason }) : error;

export const filesHandlers = (hosting: Hosting) =>
  FilesRpc.toLayer({
    ReadFile: (asked: FileAsked) =>
      Stream.unwrap(
        Effect.as(
          yours(hosting, asked.computer),
          hosting.cloud.readFile(hosting.at, asked),
        ),
      ).pipe(Stream.mapError(fromCloud)),
    FileLink: (asked: LinkAsked) =>
      yours(hosting, asked.computer).pipe(
        Effect.andThen(hosting.cloud.fileLink(hosting.at, asked)),
        Effect.mapError(fromCloud),
      ),
  });
