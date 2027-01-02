import { Effect, Schedule } from 'effect';
import { FileBytes } from '../../../capabilities/file-bytes/contract/index.ts';
import { asJpeg, isHeic, jpegName, smallPicture } from './pictures.ts';
import { lost, oneFile } from './one-file.ts';
import type { Self } from './one-file.ts';
import { printOf } from '../../../shared/index.ts';

export const prepare = (self: Self, fileId: string) =>
  Effect.gen(function* () {
    const { read, keep } = yield* FileBytes;
    const { file, which, change } = yield* oneFile(self, fileId);
    if (file === undefined) return;
    const given = yield* read(which);
    const print = given === null ? null : yield* printOf(given);
    if (given === null || print === null)
      return yield* change({ problem: lost(file) });
    const jpeg = isHeic(file) ? yield* asJpeg(given) : null;
    if (jpeg !== null) yield* keep(which, jpeg);
    yield* change({
      ...(jpeg !== null && {
        name: jpegName(file.name),
        mediaType: jpeg.type,
        bytes: jpeg.size,
        modified: null,
      }),
      print: jpeg === null ? print : yield* printOf(jpeg),
      picture: yield* smallPicture(jpeg ?? given),
      isReady: true,
    });
  }).pipe(
    Effect.retry(Schedule.spaced('2 seconds')),
    Effect.ignoreCause({ log: true }),
  );
