import { Effect, Stream } from 'effect';
import {
  type CallAsked,
  type CallFailed,
  CallsRpc,
  HostRefused,
} from '@kestack/connect-host-contract';
import type { Refused } from '../../cloud/contract/index.ts';
import { yours } from './computers.ts';
import type { Hosting } from './host.ts';

const fromCloud = <E extends CallFailed | HostRefused>(error: E | Refused) =>
  error._tag === 'Refused' ? new HostRefused({ why: error.reason }) : error;

export const callsHandlers = (hosting: Hosting) =>
  CallsRpc.toLayer({
    Call: (asked: CallAsked) =>
      yours(hosting, asked.computer).pipe(
        Effect.andThen(hosting.cloud.call(hosting.at, asked)),
        Effect.mapError(fromCloud),
      ),
    Stream: (asked: CallAsked) =>
      Stream.unwrap(
        Effect.as(
          yours(hosting, asked.computer),
          hosting.cloud.stream(hosting.at, asked),
        ),
      ).pipe(Stream.mapError(fromCloud)),
    Restart: ({ computer }) =>
      yours(hosting, computer).pipe(
        Effect.andThen(
          hosting.cloud.change(hosting.at.account, {
            _tag: 'Reload',
            computer,
            plugin: hosting.at.plugin,
          }),
        ),
        Effect.mapError(fromCloud),
      ),
  });
