import { Effect, Result } from 'effect';
import { Base64 } from 'effect/encoding';
import { nextUlid } from '@kestack/std-toolkit/core';
import type { Attachment } from '../../../../contract/index.ts';
import type { Disk } from '../../../services/disk/contract/index.ts';
import type { AttachedFile, Picture, Prompt } from '../shared/index.ts';

const IMAGES = ['image/png', 'image/jpeg', 'image/gif', 'image/webp'];

const NAME_MAX = 80;

const TITLE_LENGTH = 60;

const TITLE_WORDS = 6;

const TITLE_CHARS = 2_000;

const safeName = (name: string) =>
  name.replace(/[^\w.-]+/g, '_').slice(-NAME_MAX) || 'file';

export const attachmentsOf = (disk: Disk['Service'], session: string) =>
  Effect.map(disk.attachments, (all) => `${all}/${session.toLowerCase()}`);

export const promptOf = (
  disk: Disk['Service'],
  session: string,
  text: string,
  attachments: ReadonlyArray<Attachment>,
): Effect.Effect<Prompt> =>
  Effect.gen(function* () {
    const folder = yield* attachmentsOf(disk, session);
    const images: Array<typeof Picture.Type> = [];
    const files: Array<typeof AttachedFile.Type> = [];
    for (const { name, type, data } of attachments) {
      const bytes = Base64.decodeLenient(data);
      if (Result.isFailure(bytes))
        return yield* Effect.die(new Error(`${name} is not base64`));
      const path = `${folder}/${(yield* nextUlid).toLowerCase()}-${safeName(name)}`;
      yield* Effect.orDie(disk.save(path, bytes.success));
      if (IMAGES.includes(type)) images.push({ mediaType: type, data, path });
      else files.push({ name, type, path });
    }
    return { text, images, files, resumed: false };
  });

export const firstLine = (text: string) =>
  text.trim().split('\n')[0]!.trim().slice(0, TITLE_LENGTH) || 'New session';

export const titlePrompt = (text: string) =>
  [
    `Write a title of at most ${TITLE_WORDS} words for a coding session, from what its user asked.`,
    'Name the task the message asks for.',
    'Reply with the title only: no quotes, no punctuation at the end, no tools.',
    '',
    '<message>',
    text.length > TITLE_CHARS ? `${text.slice(0, TITLE_CHARS)}…` : text,
    '</message>',
  ].join('\n');

export const cleanTitle = (reply: string) =>
  (reply.trim().split('\n')[0] ?? '')
    .replace(/\p{C}/gu, '')
    .replace(/^[#*\s"'`“”]+|[*\s"'`“”.:!]+$/g, '')
    .split(/\s+/)
    .filter((word) => word !== '')
    .slice(0, TITLE_WORDS)
    .join(' ');
