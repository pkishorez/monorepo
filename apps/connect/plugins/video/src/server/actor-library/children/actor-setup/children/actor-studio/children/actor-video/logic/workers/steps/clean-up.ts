import { Effect, Result } from 'effect';
import type { Range } from '../../../../../../../../../../../contract/index.ts';
import { Claude } from '../../../../../../../../../../services/claude/contract/index.ts';
import { Disk } from '../../../../../../../../../../services/disk/contract/index.ts';
import { Media } from '../../../../../../../../../../services/media/contract/index.ts';
import type { Info } from '../../../../../../../../../../services/youtube/contract/index.ts';
import { type Cut, PAUSE_LIMITS, plan, totals } from '../edit/plan.ts';
import { type Sentence, sentences, type Word } from '../edit/words.ts';
import { count, length, stamp, took } from '../text/format.ts';
import { cutPrompt } from '../text/prompts.ts';
import {
  askTwice,
  chunks,
  decodeCuts,
  mergeCuts,
  savedCuts,
  sentencesKey,
} from '../text/replies.ts';
import { CUT_RULES } from '../text/rules.ts';
import {
  aboutOf,
  fail,
  filesOf,
  type Job,
  learnings,
  readJson,
  remember,
  writeJson,
} from './job.ts';

const byStrength = (job: Job, cuts: ReadonlyArray<Cut>) =>
  cuts.filter((cut) => job.strength !== 'light' || cut.kind !== 'filler-talk');

const askCuts = (job: Job, details: Info, all: ReadonlyArray<Sentence>) =>
  Effect.gen(function* () {
    const disk = yield* Disk;
    const file = filesOf(job.id).claude;
    const key = sentencesKey(all);
    const saved = (yield* disk.exists(file))
      ? savedCuts(
          yield* readJson<unknown>(file).pipe(Effect.orElseSucceed(() => null)),
          key,
          job.strength,
        )
      : null;
    if (saved !== null) {
      yield* job.say(
        `Claude: its answer for these ${count(all.length)} sentences is kept; not asking again`,
        'ads',
      );
      return { cuts: byStrength(job, saved.cuts), learnings: [] };
    }
    yield* job.say(
      `Claude: reading ${count(all.length)} sentences for ads${job.strength === 'light' ? '' : ' and filler talk'}…`,
      'ads',
    );
    const claude = yield* Claude;
    const skill = { rules: CUT_RULES, learnings: yield* learnings };
    const parts = chunks(all.length);
    const found: Array<Cut> = [];
    const learned: Array<string> = [];
    let whole = true;
    for (const [index, part] of parts.entries()) {
      const prompt = cutPrompt({
        skill,
        strength: job.strength,
        about: aboutOf(details),
        sentences: all.slice(part.from - 1, part.to),
        part:
          parts.length === 1 ? null : { index: index + 1, count: parts.length },
      });
      const answer = yield* askTwice(
        claude.ask,
        prompt,
        decodeCuts(part.from, part.to),
      );
      if (Result.isFailure(answer)) {
        whole = false;
        yield* job.say(
          `warning: Claude's answer could not be read twice (${answer.failure}); going on without its cuts${parts.length === 1 ? '' : ` for sentences ${part.from}–${part.to}`}`,
          'ads',
        );
        continue;
      }
      found.push(...answer.success.cuts);
      learned.push(...answer.success.learnings);
    }
    const cuts = mergeCuts(found);
    if (whole)
      yield* writeJson(file, {
        sentences: key,
        strength: job.strength,
        cuts,
        learnings: learned,
      });
    return { cuts: byStrength(job, cuts), learnings: learned };
  });

export const cleanUp = (job: Job) =>
  Effect.gen(function* () {
    const disk = yield* Disk;
    const media = yield* Media;
    const files = filesOf(job.id);
    const words = yield* readJson<ReadonlyArray<Word>>(files.words);
    if (words.length === 0)
      return yield* fail(
        'No words were heard in this video, so there is nothing to keep.',
      );
    const details = yield* readJson<Info>(files.info);
    const silences = yield* readJson<ReadonlyArray<Range>>(files.silences);
    const original = yield* media.probe(files.original);
    const all = sentences(words);
    yield* writeJson(files.sentences, all);
    const { cuts, learnings: learned } = yield* askCuts(job, details, all);
    yield* remember(job, learned);
    const made = plan({
      words,
      sentences: all,
      cuts,
      silences,
      strength: job.strength,
      duration: original.duration,
      fps: original.fps,
      origin: original.videoStart,
    });
    if (made.kept.length === 0)
      return yield* fail('The plan keeps nothing of this video.');
    yield* writeJson(files.plan, made);
    yield* disk.remove(files.clips);
    yield* disk.remove(files.workClips);
    const cutsMade = { kept: made.kept, removed: made.removed };
    yield* writeJson(files.cuts, cutsMade);
    yield* job.detail({ cuts: cutsMade });
    const removed = totals(made.removed);
    const counted = (kind: string) =>
      made.removed.filter((gone) => gone.kind === kind).length;
    yield* job.say(
      `${count(counted('silence'))} pauses over ${PAUSE_LIMITS[job.strength]} s → ${took(removed.silence)} removed`,
      'silence',
    );
    yield* job.say(
      `${count(counted('fillers'))} sounds that aren't words → ${took(removed.fillers)} removed`,
      'fillers',
    );
    for (const cut of cuts)
      yield* job.say(
        `cut ${stamp(all[cut.from - 1]!.start)}–${stamp(all[cut.to - 1]!.end)}  ${cut.reason}`,
        cut.kind === 'filler-talk' ? 'filler talk' : 'ads',
      );
    const shorter = Math.round((1 - made.length / made.duration) * 100);
    yield* job.say(
      `${length(made.duration)} → ${length(made.length)} (${shorter}% shorter), ${count(made.removed.length)} cuts`,
      'plan',
    );
    yield* job.update({
      result: { duration: made.length, removed, cuts: made.removed.length },
    });
  });
