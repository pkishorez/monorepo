import { Effect, Schema } from 'effect';
import { writeFiles, writeRelease } from '../bucket/index.ts';
import type { WritableBucket } from '../bucket/index.ts';
import { Release } from '../release/index.ts';
import { CannotPublish } from './errors.ts';

const APP_ID = /^[a-z][a-z0-9-]*$/;

const sha256 = (text: string) =>
  Effect.map(
    Effect.promise(() =>
      crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)),
    ),
    (digest) =>
      Array.from(new Uint8Array(digest), (byte) =>
        byte.toString(16).padStart(2, '0'),
      ).join(''),
  );

const problemsWith = ({ connect, apps }: Built) =>
  apps.flatMap(({ id, connect: builtFor }) => [
    ...(APP_ID.test(id)
      ? []
      : [`${id}: an id is lowercase letters, digits and dashes`]),
    ...(apps.filter((other) => other.id === id).length > 1
      ? [`${id}: more than one App package has this id`]
      : []),
    ...(builtFor === connect.number
      ? []
      : [
          `${id}: it is built for Connect ${builtFor}, and this is Connect ${connect.number}. Build it again`,
        ]),
  ]);

const hashed = <A extends { readonly server: string; readonly ui: string }>(
  part: A,
) =>
  Effect.all({ server: sha256(part.server), ui: sha256(part.ui) }).pipe(
    Effect.map((hashes) => ({
      named: { ...part, ...hashes },
      files: [
        [hashes.server, part.server],
        [hashes.ui, part.ui],
      ] as const,
    })),
  );

export const releaseBuilt = (built: Built) =>
  Effect.gen(function* () {
    const connect = yield* hashed(built.connect);
    const apps = yield* Effect.forEach(built.apps, hashed);
    const release: Release = {
      connect: connect.named,
      apps: apps
        .map(({ named }) => named)
        .sort((one, other) => one.id.localeCompare(other.id)),
    };
    const text = `${JSON.stringify(Schema.encodeSync(Release)(release), null, 2)}\n`;
    return {
      release,
      hash: yield* sha256(text),
      text,
      files: Object.fromEntries(
        [connect, ...apps].flatMap(({ files }) => files),
      ),
    };
  });

export const publish = (bucket: WritableBucket, built: Built) =>
  Effect.gen(function* () {
    const problems = problemsWith(built);
    if (problems.length > 0)
      return yield* new CannotPublish({ why: problems.join('\n') });
    const { files, ...written } = yield* releaseBuilt(built);
    yield* writeFiles(bucket, files);
    yield* writeRelease(bucket, written);
    return written.hash;
  });

interface Files {
  readonly server: string;
  readonly ui: string;
}

export interface Built {
  readonly connect: Files & {
    readonly number: number;
    readonly launcher: number;
  };
  readonly apps: ReadonlyArray<
    Files & {
      readonly id: string;
      readonly name: string;
      readonly icon: string;
      readonly description: string;
      readonly connect: number;
    }
  >;
}
