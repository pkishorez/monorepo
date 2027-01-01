import type { Deferred, Queue } from 'effect';
import type {
  Harness,
  Job,
  Outcome,
  Question,
  Reply,
  Session,
  Starter,
  Status,
} from '../projection/index.ts';
import type { Piece } from './adapters/index.ts';
import type { AgentError, Started, StartInput } from './contract/index.ts';

export interface Ending {
  readonly status: Outcome;
  readonly text: string;
  readonly error?: string;
}

export interface Asking {
  readonly questions: Queue.Queue<Question>;
  readonly ended: Deferred.Deferred<Ending>;
}

export interface Run {
  readonly id: string;
  readonly by: Starter;
  readonly input: Pick<StartInput, 'prompt' | 'images'> | undefined;
  readonly asking: Asking | undefined;
  readonly started: Deferred.Deferred<Started, AgentError>;
  state: State | undefined;
  queued: boolean;
  begun: boolean;
  ended: boolean;
  last: string | undefined;
  readonly steers: Array<Run>;
}

export interface Buffer extends Omit<Piece, 'text'> {
  readonly run: Run | undefined;
  text: string;
}

export interface Asked {
  readonly question: Question;
  readonly native: unknown;
  readonly run: Run | undefined;
  readonly agent: string | null;
  reply: { readonly value: Reply } | undefined;
}

export interface State {
  readonly id: string;
  readonly quiet: boolean;
  readonly runs: Array<Run>;
  readonly buffers: Map<string | null, Buffer>;
  readonly texts: Map<string, { readonly agent: string | null; text: string }>;
  readonly questions: Map<string, Asked>;
  readonly jobs: Map<string, Job>;
  taken: number;
  latest: string | undefined;
  shown: string | undefined;
  gone: boolean;
  stopped: { readonly error?: string } | undefined;
}

export const makeState = (id: string, quiet: boolean): State => ({
  id,
  quiet,
  runs: [],
  buffers: new Map(),
  texts: new Map(),
  questions: new Map(),
  jobs: new Map(),
  taken: 0,
  latest: undefined,
  shown: undefined,
  gone: false,
  stopped: undefined,
});

const statusOf = (state: State): Status => {
  if (state.questions.size > 0) return 'waiting';
  if (state.runs.some((run) => run.begun)) return 'working';
  if (state.runs.length > 0) return 'starting';
  return state.stopped === undefined ? 'idle' : 'stopped';
};

export const snapshot = (harness: Harness, state: State): Session => {
  const status = statusOf(state);
  const error = state.stopped?.error;
  return {
    type: 'session',
    session: state.id,
    harness,
    status,
    queued: state.runs.filter((run) => run.queued && !run.begun).length,
    questions: [...state.questions.values()].map((asked) => asked.question),
    jobs: [...state.jobs.values()],
    ...(status === 'stopped' && error !== undefined ? { error } : {}),
  };
};

const hasAgentJob = (state: State): boolean =>
  [...state.jobs.values()].some((job) => job.kind === 'agent');

export const isOpen = (state: State, asked: Asked): boolean => {
  if (asked.run !== undefined && !asked.run.ended) return true;
  return asked.agent === null ? asked.run === undefined : hasAgentJob(state);
};

export const forgetTexts = (state: State) => {
  if (!hasAgentJob(state)) return state.texts.clear();
  for (const [block, text] of state.texts)
    if (text.agent === null) state.texts.delete(block);
};
