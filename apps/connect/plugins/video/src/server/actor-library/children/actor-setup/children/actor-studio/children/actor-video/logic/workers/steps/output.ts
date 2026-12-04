import { Clock, Effect, Result } from 'effect';
import type { Summary } from '../../../../../../../../../../../contract/index.ts';
import { Claude } from '../../../../../../../../../../services/claude/contract/index.ts';
import { Disk } from '../../../../../../../../../../services/disk/contract/index.ts';
import { Media } from '../../../../../../../../../../services/media/contract/index.ts';
import type { Info } from '../../../../../../../../../../services/youtube/contract/index.ts';
import { type Plan, totals } from '../edit/plan.ts';
import {
  lines as fullLines,
  type Sentence,
  shortTime,
  trimmed,
  type Word,
} from '../edit/words.ts';
import { count, length, took } from '../text/format.ts';
import { summaryMarkdown, transcriptMarkdown } from '../text/markdown.ts';
import { summaryPrompt } from '../text/prompts.ts';
import { askTwice, decodeSummary } from '../text/replies.ts';
import { SUMMARY_RULES } from '../text/rules.ts';
import {
  aboutOf,
  fail,
  filesOf,
  type Job,
  learnings,
  readJson,
  remember,
  since,
} from './job.ts';

const LENGTH_SLACK = 1;

export const render = (job: Job) =>
  Effect.gen(function* () {
    const disk = yield* Disk;
    const media = yield* Media;
    const files = filesOf(job.id);
    const started = yield* Clock.currentTimeMillis;
    const made = yield* readJson<Plan>(files.plan);
    yield* media.render({
      original: files.original,
      kept: made.kept,
      fps: made.fps,
      origin: made.origin,
      folder: files.render,
      out: files.short,
      progress: (fraction) => job.progress(Math.min(0.99, fraction)),
      say: (text) => job.say(text),
    });
    const short = yield* media.probe(files.short);
    if (Math.abs(short.duration - made.length) > LENGTH_SLACK)
      return yield* fail(
        `The short video is ${length(short.duration)} long, but the plan says ${length(made.length)}.`,
      );
    yield* disk.move(files.short, files.video);
    yield* disk.remove(files.render);
    yield* job.update({
      result: {
        duration: short.duration,
        removed: totals(made.removed),
        cuts: made.removed.length,
      },
      assets: { video: job.ref(files.video) },
    });
    yield* job.progress(
      1,
      `${length(short.duration)} written in ${took(yield* since(started))}; length checked`,
    );
  });

const readMade = (job: Job) =>
  Effect.gen(function* () {
    const files = filesOf(job.id);
    const words = yield* readJson<ReadonlyArray<Word>>(files.words);
    const all = yield* readJson<ReadonlyArray<Sentence>>(files.sentences);
    const made = yield* readJson<Plan>(files.plan);
    const details = yield* readJson<Info>(files.info);
    const cut = new Set(
      made.cuts.flatMap((c) =>
        Array.from({ length: c.to - c.from + 1 }, (_, i) => c.from + i),
      ),
    );
    return { all, made, details, short: trimmed(words, all, made.kept, cut) };
  });

export const transcripts = (job: Job) =>
  Effect.gen(function* () {
    const disk = yield* Disk;
    const files = filesOf(job.id);
    const { all, details, short } = yield* readMade(job);
    const full = fullLines(all);
    const kept = short.map(({ start, end, text }) => ({ start, end, text }));
    yield* job.detail({ transcript: { full, trimmed: kept } });
    yield* disk.write(
      files.transcriptMd,
      transcriptMarkdown(
        details.title,
        'The trimmed transcript, at times of the short video.',
        kept,
      ),
    );
    yield* disk.write(
      files.transcriptFullMd,
      transcriptMarkdown(
        details.title,
        'The full transcript, at times of the original video.',
        full,
      ),
    );
    yield* job.update({
      assets: {
        transcript: job.ref(files.transcriptMd),
        transcriptFull: job.ref(files.transcriptFullMd),
      },
    });
    yield* job.say('original and trimmed written');
  });

const wordCount = (text: string) =>
  text.split(/\s+/).filter((w) => w !== '').length;

export const summary = (job: Job) =>
  Effect.gen(function* () {
    const disk = yield* Disk;
    const files = filesOf(job.id);
    const { made, details, short } = yield* readMade(job);
    if (short.length === 0)
      return yield* fail('The short video has no sentences to summarise.');
    const map = shortTime(made.kept);
    const about = aboutOf(details);
    const chapters = about.chapters
      .map((chapter) => ({ title: chapter.title, start: map(chapter.start) }))
      .filter(
        (chapter, i, all) => i === 0 || chapter.start > all[i - 1]!.start,
      );
    const claude = yield* Claude;
    const answer = yield* askTwice(
      claude.ask,
      summaryPrompt({
        skill: { rules: SUMMARY_RULES, learnings: yield* learnings },
        about: { ...about, chapters },
        sentences: short,
      }),
      decodeSummary(short.length),
    );
    if (Result.isFailure(answer))
      return yield* fail(
        `Claude's summary could not be read twice: ${answer.failure}`,
      );
    const at = (sentence: number) => {
      const line = short[sentence - 1]!;
      return { at: line.start, atOriginal: line.original };
    };
    const result: Summary = {
      overview: answer.success.overview,
      points: answer.success.points.map((point) => ({
        text: point.text,
        ...at(point.sentence),
      })),
      chapters: answer.success.chapters
        .map((chapter) => ({ title: chapter.title, ...at(chapter.sentence) }))
        .sort((a, b) => a.at - b.at),
    };
    yield* job.detail({ summary: result });
    yield* disk.write(files.summaryMd, summaryMarkdown(details.title, result));
    yield* job.update({ assets: { summary: job.ref(files.summaryMd) } });
    yield* remember(job, answer.success.learnings);
    const words =
      wordCount(result.overview) +
      result.points.reduce((sum, p) => sum + wordCount(p.text), 0);
    yield* job.say(
      `${count(result.chapters.length)} chapters, ${count(words)} words`,
    );
  });
