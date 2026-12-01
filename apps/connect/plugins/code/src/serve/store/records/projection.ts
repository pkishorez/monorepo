import {
  antigravity,
  claude,
  codex,
  type Entry,
  join,
  type Message,
  type Projector,
} from '@kestack/ai-toolkit/projection';
import type { Harness } from '../../../plugin.ts';
import type { RawRecord, Writer } from '../table.ts';
import { type OwnRecord, projectOwn } from './own.ts';

export interface Target {
  readonly session: string;
  readonly harness: Harness;
  readonly native: string | null;
}

type AnyProjector = Projector<unknown, unknown, unknown>;

const PROJECTORS: Readonly<Record<Harness, AnyProjector>> = {
  claude: claude as unknown as AnyProjector,
  codex: codex as unknown as AnyProjector,
  antigravity: antigravity as unknown as AnyProjector,
};

interface Run {
  readonly writer: Writer;
  readonly entries: Array<Entry<unknown>>;
}

const parsed = (record: RawRecord): Entry<unknown> | null => {
  try {
    return { id: record.id, at: record.at, record: JSON.parse(record.record) };
  } catch {
    return null;
  }
};

const runsOf = (records: ReadonlyArray<RawRecord>): ReadonlyArray<Run> => {
  const runs: Array<Run> = [];
  for (const record of records) {
    const entry = parsed(record);
    if (entry === null) continue;
    const last = runs.at(-1);
    if (last?.writer === record.writer) last.entries.push(entry);
    else runs.push({ writer: record.writer, entries: [entry] });
  }
  return runs;
};

const unreadable = (run: Run, cause: unknown): ReadonlyArray<Message> => {
  const first = run.entries[0]!;
  return [
    {
      id: first.id,
      at: first.at,
      agent: null,
      role: 'system',
      parts: [
        {
          type: 'error',
          message: `${run.entries.length} records of ${run.writer} could not be drawn: ${cause instanceof Error ? cause.message : String(cause)}`,
        },
      ],
    },
  ];
};

const projectRun = (
  target: Target,
  run: Run,
  limit: number | undefined,
): ReadonlyArray<Message> => {
  try {
    if (run.writer === 'code')
      return projectOwn(run.entries as ReadonlyArray<Entry<OwnRecord>>);
    return PROJECTORS[run.writer].project(run.entries, {
      session: target.native ?? '',
      ...(limit === undefined ? {} : { limit }),
    });
  } catch (cause) {
    return unreadable(run, cause);
  }
};

export const projected = (
  target: Target,
  records: ReadonlyArray<RawRecord>,
  limit?: number,
): ReadonlyArray<Message> =>
  join(runsOf(records).flatMap((run) => projectRun(target, run, limit)));
