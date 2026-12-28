import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Button } from '../../components/button/index.ts';
import { CopyButton } from '../../components/copy-button/index.ts';
import { Progress } from '../../components/progress/index.ts';
import { cn } from '../../foundations/index.ts';
import { Freshness, freshness } from '../freshness/index.ts';
import {
  BUILD_BAR_CLASS,
  BUILD_CLASS,
  BUILD_FAILED_BAR_CLASS,
  BUILD_WHEN_CLASS,
  FAILED_CLASS,
  HISTORY_TITLE_CLASS,
  LOG_CLASS,
  NUMBER_CLASS,
  NUMBER_NAME_CLASS,
  NUMBER_VALUE_CLASS,
  NUMBERS_CLASS,
  PROBLEM_CLASS,
  REPORT_CLASS,
  STATE_CLASS,
  STATE_LINE_CLASS,
  STATE_TEXT_CLASS,
  STATE_TITLE_CLASS,
} from './styles.ts';
import { duration, fileSize, sizeChange } from './words.ts';

const SHOWN_BUILDS = 5;
const TICK_MS = 1000;
const NEARLY_DONE = 0.95;

/** One build that ended. */
export type Build = {
  /** When it ended, in ms since the epoch. */
  readonly at: number;
  readonly tookMillis: number;
  /** How long what it built took to run again, `null` until it does. */
  readonly restartMillis: number | null;
  /** How large its files are, in bytes, `null` when it failed. */
  readonly size: number | null;
  readonly hasFailed: boolean;
};

const usePassed = (since: number) => {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), TICK_MS);
    return () => clearInterval(timer);
  }, [since]);
  return Math.max(0, now - since);
};

export type BuildTimeProps = {
  /** When the build started, in ms since the epoch. */
  readonly since: number;
};

/** How long a build has run for, counting up each second: "4s". */
export function BuildTime({ since }: BuildTimeProps) {
  return (
    <span className="tabular-nums">{Math.floor(usePassed(since) / 1000)}s</span>
  );
}

export type BuildReportProps = {
  /** The build under way, or `null` for none. */
  readonly building: {
    readonly startedAt: number;
    readonly lines: ReadonlyArray<string>;
  } | null;
  /** Why the last build failed, or `null` when it did not. */
  readonly problem: {
    readonly why: string;
    readonly lines: ReadonlyArray<string>;
  } | null;
  /** The builds that ended, newest first. */
  readonly history: ReadonlyArray<Build>;
  /** Whether a build that worked is there to use. */
  readonly isBuilt: boolean;
  /** Why it can't be built just now, such as "Ada-Mini is away"; the button is off while it is there. */
  readonly away?: string | null;
  /** Builds it again. */
  readonly onReload: () => void;
  /** Ends the build under way; left out, there is no button for it. */
  readonly onStop?: (() => void) | undefined;
};

const usualTime = (history: ReadonlyArray<Build>) => {
  const good = history.filter(({ hasFailed }) => !hasFailed);
  return good.length === 0
    ? null
    : good.reduce((sum, { tookMillis }) => sum + tookMillis, 0) / good.length;
};

const stateSaid = ({
  problem,
  history,
  isBuilt,
}: Pick<BuildReportProps, 'problem' | 'history' | 'isBuilt'>) => {
  const [last] = history;
  if (problem !== null)
    return {
      title: 'Build failed',
      line: isBuilt
        ? `${problem.why}. The last good build is still running.`
        : `${problem.why}. Fix it, then reload.`,
    };
  if (!isBuilt) return { title: 'Not built yet', line: 'Reload to build it.' };
  return {
    title: 'Running your last build',
    line:
      last === undefined
        ? 'Reload after you change its code.'
        : `Built ${freshness(last.at)} in ${duration(last.tookMillis)}.`,
  };
};

/**
 * How something built from a folder stands: the build under way with what it
 * prints, why the last one failed, or how long the last ones took.
 */
export function BuildReport({
  building,
  problem,
  history,
  isBuilt,
  away = null,
  onReload,
  onStop,
}: BuildReportProps) {
  if (building !== null)
    return (
      <div className={REPORT_CLASS}>
        <Building
          building={building}
          usual={usualTime(history)}
          isBuilt={isBuilt}
          onStop={onStop}
        />
      </div>
    );
  const { title, line } = stateSaid({ problem, history, isBuilt });
  const good = history.filter(({ hasFailed }) => !hasFailed);
  return (
    <div className={REPORT_CLASS}>
      <State
        title={title}
        line={away === null ? line : `${away}, so it can’t be built now.`}
      >
        <Button size="sm" disabled={away !== null} onClick={onReload}>
          Reload
        </Button>
      </State>
      {problem !== null && problem.lines.length > 0 && (
        <div className={PROBLEM_CLASS}>
          <Log lines={problem.lines} />
          <CopyButton
            text={[problem.why, ...problem.lines].join('\n')}
            label="Copy the error"
            variant="secondary"
            size="sm"
          >
            Copy error
          </CopyButton>
        </div>
      )}
      {problem === null && good[0] !== undefined && (
        <Numbers last={good[0]} before={good[1]} />
      )}
      {history.length > 1 && <History builds={history} />}
    </div>
  );
}

function State({
  title,
  line,
  children,
}: {
  readonly title: ReactNode;
  readonly line: string;
  readonly children: ReactNode;
}) {
  return (
    <div className={STATE_CLASS}>
      <div role="status" className={STATE_TEXT_CLASS}>
        <span className={STATE_TITLE_CLASS}>{title}</span>
        <span className={STATE_LINE_CLASS}>{line}</span>
      </div>
      {children}
    </div>
  );
}

function Building({
  building: { startedAt, lines },
  usual,
  isBuilt,
  onStop,
}: {
  readonly building: NonNullable<BuildReportProps['building']>;
  readonly usual: number | null;
  readonly isBuilt: boolean;
  readonly onStop: BuildReportProps['onStop'];
}) {
  const passed = usePassed(startedAt);
  return (
    <>
      <div className={STATE_CLASS}>
        <div className={STATE_TEXT_CLASS}>
          <span className={STATE_TITLE_CLASS}>
            <span role="status">Building…</span> {Math.floor(passed / 1000)}s
          </span>
          <span className={STATE_LINE_CLASS}>
            {[
              usual === null
                ? 'The first build.'
                : `Usually about ${duration(usual)}.`,
              ...(isBuilt ? ['The last one runs until it’s ready.'] : []),
            ].join(' ')}
          </span>
        </div>
        {onStop !== undefined && (
          <Button size="sm" variant="secondary" onClick={onStop}>
            Stop
          </Button>
        )}
      </div>
      <Progress
        label="Building"
        value={
          usual === null ? null : 100 * Math.min(NEARLY_DONE, passed / usual)
        }
      />
      <Log lines={lines} />
    </>
  );
}

function Log({ lines }: { readonly lines: ReadonlyArray<string> }) {
  const box = useRef<HTMLPreElement>(null);
  const text = lines.join('\n');
  useLayoutEffect(() => {
    if (box.current !== null) box.current.scrollTop = box.current.scrollHeight;
  }, [text]);
  return (
    <pre
      ref={box}
      data-log
      tabIndex={0}
      aria-label="What the build printed"
      className={LOG_CLASS}
    >
      {text}
    </pre>
  );
}

function Numbers({
  last,
  before,
}: {
  readonly last: Build;
  readonly before: Build | undefined;
}) {
  const numbers = [
    { name: 'Build', value: duration(last.tookMillis) },
    {
      name: 'Restart',
      value: last.restartMillis === null ? '–' : duration(last.restartMillis),
    },
    ...(last.size === null
      ? []
      : [
          {
            name: sizeChange(last.size, before?.size ?? undefined),
            value: fileSize(last.size),
          },
        ]),
  ];
  return (
    <dl className={NUMBERS_CLASS}>
      {numbers.map(({ name, value }) => (
        <div key={name} className={NUMBER_CLASS}>
          <dt className={NUMBER_NAME_CLASS}>{name}</dt>
          <dd className={NUMBER_VALUE_CLASS}>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

function History({ builds }: { readonly builds: ReadonlyArray<Build> }) {
  const shown = builds.slice(0, SHOWN_BUILDS);
  const longest = Math.max(...shown.map(({ tookMillis }) => tookMillis), 1);
  return (
    <section aria-label="Last builds">
      <h3 className={HISTORY_TITLE_CLASS}>Last builds</h3>
      <ul>
        {shown.map(({ at, tookMillis, hasFailed }) => (
          <li key={at} className={BUILD_CLASS}>
            <Freshness at={at} className={BUILD_WHEN_CLASS} />
            <span
              aria-hidden
              className={cn(
                BUILD_BAR_CLASS,
                hasFailed && BUILD_FAILED_BAR_CLASS,
              )}
              style={{ width: `${(100 * tookMillis) / longest}%` }}
            />
            <span className={hasFailed ? FAILED_CLASS : undefined}>
              {hasFailed && 'Failed, '}
              {duration(tookMillis)}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
