import { Effect } from 'effect';
import {
  type Clip,
  ClipFailed,
  type Cuts,
  NotReady,
  type Range,
} from '../../../../../../../../../../contract/index.ts';
import { Disk } from '../../../../../../../../../services/disk/contract/index.ts';
import { Media } from '../../../../../../../../../services/media/contract/index.ts';
import { clipPlan, type ClipPlan } from './plan.ts';
import { filesOf } from '../../../../../../../../logic/shared/index.ts';
import {
  fingerprint,
  readJson,
  writeJson,
} from '../../../../logic/shared/index.ts';

export const makeClip = (
  id: string,
  n: number,
  ref: (file: string) => string,
) =>
  Effect.gen(function* () {
    const disk = yield* Disk;
    const media = yield* Media;
    const files = filesOf(id);
    const failed = (message: string) => new ClipFailed({ id, n, message });
    if (!(yield* disk.exists(files.cuts)))
      return yield* new NotReady({
        id,
        message: `${id} has no cuts yet: its clean-up step is not done.`,
      });
    const cuts = yield* readJson<Cuts>(files.cuts).pipe(
      Effect.mapError((error) => failed(error.message)),
    );
    const cut = cuts.removed[n];
    if (cut === undefined)
      return yield* failed(
        cuts.removed.length === 0
          ? `${id} has no cut ${n}: nothing was removed.`
          : `${id} has no cut ${n}: its cuts are 0 to ${cuts.removed.length - 1}.`,
      );
    if (!(yield* disk.exists(files.original)))
      return yield* new NotReady({
        id,
        message: `The original of ${id} is not downloaded, so its cuts cannot be played.`,
      });
    const source: Range = { start: cut.start, end: cut.end };
    const name = `${n}-${fingerprint(JSON.stringify(source)).slice(0, 8)}`;
    const out = `${files.clips}/${name}.mp4`;
    const about = `${files.workClips}/${name}.json`;
    if ((yield* disk.exists(out)) && (yield* disk.exists(about))) {
      const kept = yield* readJson<ClipPlan>(about).pipe(
        Effect.orElseSucceed(() => null),
      );
      if (kept !== null)
        return { ref: ref(out), removed: kept.removed } satisfies Clip;
    }
    const made = yield* Effect.gen(function* () {
      const original = yield* media.probe(files.original);
      const planned = clipPlan(source, original.duration);
      yield* media.clip({
        original: files.original,
        ranges: planned.ranges,
        out,
      });
      yield* writeJson(about, planned);
      return planned;
    }).pipe(Effect.mapError((error) => failed(error.message)));
    return { ref: ref(out), removed: made.removed } satisfies Clip;
  });
