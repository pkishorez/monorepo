import { Effect, Layer, Stream } from 'effect';
import { ReplicaStorage, ReplicaStorageError } from '@kestack/replica-toolkit';
import { ReplicaMemory } from '@kestack/replica-toolkit/memory';
import {
  chatAsked,
  filesToSend,
  messagesToSend,
  replicaLayer,
} from '../../../../replica/index.ts';
import type {
  ChatSeen,
  Computer,
  FileToSend,
  MessageToSend,
} from '../../../../replica/index.ts';
import { CloudUi } from '../../../../services/cloud-ui/contract/index.ts';
import { Cloud } from '../../../../services/cloud/contract/index.ts';
import { ConnectServer } from '../../../../services/connect-server/contract/index.ts';
import { fileBytesLayer } from '../capabilities/file-bytes/real/index.ts';

type Uploads = ConnectServer['Service']['uploads'];

export const AT = { account: 'ada', computer: 'ada-mini' };

const MINI: Computer = {
  computerId: AT.computer,
  name: 'Ada-Mini',
  status: { _tag: 'Online', address: 'https://ada-mini.test', key: 'one' },
  serverSha256: 'connect-1',
  problem: null,
  lastHeardAt: '2026-01-01T00:00:00.000Z',
  apps: [],
};

export const file = (
  fileId: string,
  is: Partial<FileToSend> = {},
): FileToSend => ({
  fileId,
  name: fileId,
  mediaType: '',
  bytes: 4,
  place: 'a-chat',
  promptId: null,
  addedAt: 1,
  modified: 1,
  isReady: true,
  isThere: false,
  print: null,
  picture: null,
  problem: null,
  ...is,
});

export const message = (
  promptId: string,
  fileIds: ReadonlyArray<string>,
  is: Partial<MessageToSend> = {},
): MessageToSend => ({
  promptId,
  chatId: 'a-chat',
  text: promptId,
  files: fileIds.map((fileId) => ({
    fileId,
    name: fileId,
    mediaType: '',
    bytes: 4,
  })),
  at: 1,
  start: null,
  isTakenBack: false,
  ...is,
});

export const chat = (chatId: string): ChatSeen => ({
  ...chatAsked({
    chatId,
    agentId: 'claude',
    settings: { model: null, effort: null, speed: null },
    promptId: 'before',
    text: 'Hello',
    at: 1,
  }),
  status: 'Resting',
  prompts: [],
});

interface Broken {
  readonly reads?: (table: string) => boolean;
  readonly writes?: (table: string, rows: ReadonlyArray<unknown>) => boolean;
}

const full = new ReplicaStorageError({ message: 'The disk is full' });

const storageWith = ({ reads, writes }: Broken) =>
  Layer.effect(ReplicaStorage)(
    Effect.map(ReplicaStorage, (storage) => ({
      ...storage,
      open: (spec) =>
        Effect.map(storage.open(spec), (table) => {
          const name = spec.path.split('/').at(-1) ?? '';
          return {
            ...table,
            read: (filter) =>
              reads?.(name) ? Effect.fail(full) : table.read(filter),
            write: (change) =>
              writes?.(
                name,
                change.put.map(({ value }) => value),
              )
                ? Effect.fail(full)
                : table.write(change),
          };
        }),
    })),
  ).pipe(Layer.provide(ReplicaMemory.layer()));

export const onDevice = <A, E>(
  work: Effect.Effect<A, E, Here>,
  {
    uploads = {},
    chats = [chat('a-chat')],
    ...broken
  }: Broken & {
    readonly uploads?: Partial<Uploads>;
    readonly chats?: ReadonlyArray<ChatSeen>;
  } = {},
) =>
  Effect.runPromise(
    work.pipe(
      Effect.provide(
        fileBytesLayer().pipe(
          Layer.provideMerge(replicaLayer),
          Layer.provideMerge(storageWith(broken)),
          Layer.provideMerge(
            Layer.mergeAll(
              Layer.mock(Cloud)({
                computers: { get: Effect.succeed([MINI]) },
              } as never),
              Layer.mock(CloudUi)({
                accounts: { watch: Stream.never },
              } as never),
              Layer.mock(ConnectServer)({
                chats: {
                  watch: () => Stream.concat(Stream.make(chats), Stream.never),
                },
                uploads,
              } as never),
            ),
          ),
        ),
      ),
    ),
  );

type Here =
  | Layer.Success<typeof replicaLayer>
  | Layer.Success<ReturnType<typeof fileBytesLayer>>
  | ReplicaStorage
  | CloudUi
  | ConnectServer;

const read = <A>(value: A) => ({ value: { _tag: 'Success', value } });

export const selfHere = (
  send: (message: unknown) => Effect.Effect<void> = () => Effect.void,
) => {
  const get = Effect.gen(function* () {
    const { status } = MINI;
    return {
      props: {
        account: { id: AT.account },
        computer: MINI,
        computers: [MINI],
        chatId: 'a-chat',
        connections: {
          connectServer: MINI.serverSha256,
          computers: {
            [AT.computer]: {
              link: status._tag,
              seen: { apps: [], leftBehind: [] },
            },
          },
        },
      },
      data: {
        files: read(yield* filesToSend(AT)),
        messages: read(yield* messagesToSend(AT)),
        chats: read([chat('a-chat')]),
        sent: { value: [] },
      },
    };
  });
  return { get, until: () => get, send } as never;
};
