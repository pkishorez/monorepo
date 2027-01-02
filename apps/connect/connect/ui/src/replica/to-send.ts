import { Effect, Layer, Schema } from 'effect';
import { Replica } from '@kestack/replica-toolkit';
import type { ReplicaResult } from '@kestack/replica-toolkit';
import {
  ChatFile,
  ChatSettings,
} from '@kestack/connect-contracts/connect-server/for-connect-ui';
import { ComputerGroup, TheComputer } from './groups.ts';

const OnComputer = Schema.Struct(TheComputer);

export const FileToSend = Schema.Struct({
  ...ChatFile.fields,
  place: Schema.String,
  promptId: Schema.NullOr(Schema.String),
  addedAt: Schema.Finite,
  isReady: Schema.Boolean,
  arrived: Schema.Finite,
  isThere: Schema.Boolean,
  print: Schema.NullOr(Schema.String),
  picture: Schema.NullOr(Schema.String),
  problem: Schema.NullOr(
    Schema.Struct({ isLost: Schema.Boolean, why: Schema.String }),
  ),
});

export const MessageToSend = Schema.Struct({
  promptId: Schema.String,
  chatId: Schema.String,
  text: Schema.String,
  files: Schema.Array(ChatFile),
  at: Schema.Finite,
  start: Schema.NullOr(
    Schema.Struct({
      agentId: Schema.String,
      settings: ChatSettings,
      without: Schema.Array(Schema.String),
    }),
  ),
  isTakenBack: Schema.Boolean,
});

const KeptBytes = Schema.Struct({
  fileId: Schema.String,
  bytes: Schema.declare((value): value is Blob => value instanceof Blob),
});

export const FilesToSend = Replica.collection('files-to-send', {
  group: ComputerGroup,
  schema: FileToSend,
  id: 'fileId',
});

export const MessagesToSend = Replica.collection('messages-to-send', {
  group: ComputerGroup,
  schema: MessageToSend,
  id: 'promptId',
});

export const BytesToSend = Replica.collection('bytes-to-send', {
  group: ComputerGroup,
  schema: KeptBytes,
  id: 'fileId',
});

export const KnownFilesToSend = Replica.query('KnownFilesToSend', {
  requires: { files: FilesToSend },
  args: OnComputer,
  query:
    (computer, { files }) =>
    (q) =>
      q
        .from({ file: files.at(computer) })
        .orderBy(({ file }) => file.addedAt, 'asc'),
});

export const KnownMessagesToSend = Replica.query('KnownMessagesToSend', {
  requires: { messages: MessagesToSend },
  args: OnComputer,
  query:
    (computer, { messages }) =>
    (q) =>
      q
        .from({ message: messages.at(computer) })
        .orderBy(({ message }) => message.at, 'asc'),
});

const KnownBytesToSend = Replica.query('KnownBytesToSend', {
  requires: { kept: BytesToSend },
  args: OnComputer,
  query:
    (computer, { kept }) =>
    (q) =>
      q.from({ one: kept.at(computer) }),
});

const rowsIn = <A, E>(
  read: ReplicaResult<ReadonlyArray<A>, E>,
): ReadonlyArray<A> => (read._tag === 'Pending' ? [] : (read.value ?? []));

export const filesToSend = (computer: typeof OnComputer.Type) =>
  Effect.map(KnownFilesToSend.effect.snapshot(computer), rowsIn);

export const messagesToSend = (computer: typeof OnComputer.Type) =>
  Effect.map(KnownMessagesToSend.effect.snapshot(computer), rowsIn);

export const bytesToSend = (computer: typeof OnComputer.Type) =>
  Effect.map(KnownBytesToSend.effect.snapshot(computer), rowsIn);

export const toSendLayer = Layer.mergeAll(
  FilesToSend.layer,
  MessagesToSend.layer,
  BytesToSend.layer,
);

export type FileToSend = typeof FileToSend.Type;
export type MessageToSend = typeof MessageToSend.Type;
