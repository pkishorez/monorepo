import { Fragment, useMemo, useRef } from 'react';
import type { CSSProperties } from 'react';
import { cn } from '../../../foundations/index.ts';
import {
  BOX_CLASS,
  SCROLL_CLASS,
  useHighlight,
  useSeen,
  Words,
} from '../highlight/index.ts';
import type { Line } from '../highlight/index.ts';
import {
  DIFF_CLASS,
  GAP_CLASS,
  NUMBER_CLASS,
  ROW_CLASSES,
  SIGN_CLASSES,
  TEXT_CLASS,
} from './styles.ts';
import { diffLines, hunksOf, parsePatch } from './lines.ts';
import type { DiffHunk, DiffLine } from './lines.ts';

/*
 * A change to one file, as a tool call shows it: a row per line, what
 * it adds and what it takes away, each with its number in the file, and
 * the unchanged lines around it. Made from the text before and after, or
 * from a unified patch. Unchanged lines far from any change are left
 * out, and a gap between hunks says so. The text before and the text
 * after are each highlighted whole, so a line reads in its context, as
 * the source does.
 */

export type DiffProps = (
  | {
      /** The text before the change. */
      readonly before: string;
      /** The text after it. */
      readonly after: string;
      readonly patch?: undefined;
    }
  | {
      /** A unified patch, as `git diff` writes it, `@@` headers and all. */
      readonly patch: string;
      readonly before?: undefined;
      readonly after?: undefined;
    }
) & {
  /** Its language: a name, an extension, or the file's name. */
  readonly language?: string | undefined;
  /** Still arriving: shown plain until it ends. */
  readonly streaming?: boolean;
  /** For placing it only. Added last. */
  readonly className?: string;
};

const SIGNS = { added: '+', removed: '−', context: ' ' } as const;

/** The lines of one side, the before or the after, as one text. */
const sideOf = (lines: ReadonlyArray<DiffLine>, skip: DiffLine['kind']) =>
  lines
    .filter((line) => line.kind !== skip)
    .map((line) => line.text)
    .join('\n');

export function Diff({
  before,
  after,
  patch,
  language,
  streaming = false,
  className,
}: DiffProps) {
  const hunks = useMemo(
    () =>
      patch === undefined
        ? hunksOf(diffLines(before, after))
        : parsePatch(patch),
    [before, after, patch],
  );
  const lines = useMemo(() => hunks.flat(), [hunks]);
  const box = useRef<HTMLDivElement>(null);
  const ready = useSeen(box) && !streaming;
  const old = useHighlight(sideOf(lines, 'added'), language, ready);
  const next = useHighlight(sideOf(lines, 'removed'), language, ready);
  const digits = String(
    Math.max(1, ...lines.map((line) => line.after ?? line.before ?? 0)),
  ).length;

  const rows = wordsOf(hunks, old, next);

  return (
    <div
      ref={box}
      data-slot="diff"
      className={cn(BOX_CLASS, className)}
      style={{ '--digits': digits } as CSSProperties}
    >
      <div className={SCROLL_CLASS}>
        <div className={DIFF_CLASS}>
          {rows.length === 0 && <div className={GAP_CLASS}>No changes.</div>}
          {rows.map((hunk, each) => (
            <Fragment key={each}>
              {each > 0 && (
                <div
                  className={GAP_CLASS}
                  aria-label="Unchanged lines left out"
                >
                  ⋯
                </div>
              )}
              {hunk.map(({ line, words }, at) => (
                <Row key={at} line={line} words={words} />
              ))}
            </Fragment>
          ))}
        </div>
      </div>
    </div>
  );
}

/**
 * Each hunk's lines, with their words from the side each is on: a
 * removed line's from the text before, every other from the text after.
 */
const wordsOf = (
  hunks: ReadonlyArray<DiffHunk>,
  old: ReadonlyArray<Line>,
  next: ReadonlyArray<Line>,
) => {
  let inOld = 0;
  let inNew = 0;
  return hunks.map((hunk) =>
    hunk.map((line) => {
      if (line.kind === 'removed') return { line, words: old[inOld++] };
      if (line.kind === 'context') inOld++;
      return { line, words: next[inNew++] };
    }),
  );
};

/** One line: its number in its file, its mark, and its words. */
function Row({
  line,
  words,
}: {
  readonly line: DiffLine;
  readonly words: Line | undefined;
}) {
  return (
    <div data-kind={line.kind} className={ROW_CLASSES[line.kind]}>
      <span className={NUMBER_CLASS}>
        {line.kind === 'removed' ? line.before : line.after}
      </span>
      <span aria-hidden className={SIGN_CLASSES[line.kind]}>
        {SIGNS[line.kind]}
      </span>
      <span className={TEXT_CLASS}>
        {words === undefined ? line.text : <Words line={words} />}
      </span>
    </div>
  );
}
