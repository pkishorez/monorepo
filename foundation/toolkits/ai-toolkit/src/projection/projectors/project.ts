import { Schema } from 'effect';
import {
  isObject,
  json,
  LIMIT,
  PartSchema,
  PROJECTION,
  type AgentRecord,
  type Message,
  type Part,
  type Projected,
  type Projector,
} from '../shared/index.ts';
import { antigravity } from './antigravity/index.ts';
import { claude } from './claude/index.ts';
import { codex } from './codex/index.ts';
import { opencode } from './opencode/index.ts';

export interface Stored {
  readonly id: string;
  readonly record: AgentRecord;
}

type Any = Projector<unknown, unknown, unknown, unknown, unknown>;

const PROJECTORS: Readonly<Record<string, Any>> = {
  claude: claude as Any,
  codex: codex as Any,
  antigravity: antigravity as Any,
  opencode: opencode as Any,
};

const main = (...parts: ReadonlyArray<Part>): Projected => ({
  agent: null,
  parts,
});

const isProjected = Schema.is(
  Schema.Struct({
    agent: Schema.NullOr(Schema.String),
    parts: Schema.Array(PartSchema),
  }),
);

const readOr = (
  fallback: Projected,
  read: () => Projected | undefined,
): Projected | undefined => {
  try {
    const projected = read();
    return projected === undefined || isProjected(projected)
      ? projected
      : fallback;
  } catch {
    return fallback;
  }
};

const partsOf = (record: AgentRecord): Projected | undefined => {
  const { data, session } = record;
  const projector = PROJECTORS[record.harness];
  const unknown = main({ type: 'unknown', data: json(data) });
  if (projector === undefined) return unknown;
  switch (data.type) {
    case 'started':
      return main({ type: 'start', by: data.by });
    case 'prompted':
      return main({
        type: 'prompt',
        text: data.prompt,
        images: data.images,
        steered: false,
      });
    case 'queued':
      return main({ type: 'queued', position: data.position });
    case 'began':
      return main({ type: 'began' });
    case 'raw': {
      const { record: raw } = data;
      return isObject(raw)
        ? readOr(unknown, () => projector.raw(raw, { session, limit: LIMIT }))
        : undefined;
    }
    case 'text': {
      const { agent, ...text } = data;
      return { agent, parts: [text] };
    }
    case 'steered':
      return readOr(unknown, () => main(projector.steered(data.native)));
    case 'asked': {
      const question = {
        type: 'question',
        kind: 'approval',
        title: 'The agent asks',
        items: [],
        request: data.request,
      } as const;
      return readOr({ agent: data.agent, parts: [question] }, () => ({
        agent: data.agent,
        parts: [
          {
            ...question,
            ...projector.question(data.native),
            request: data.request,
          },
        ],
      }));
    }
    case 'answered':
    case 'expired':
      return main(data);
    case 'jobStarted':
      return main({ type: 'job', job: data.job });
    case 'jobEnded':
      return main({ type: 'jobEnd', job: data.job, status: data.status });
    case 'ended': {
      const { native, ...end } = data;
      const ending = { ...end, type: 'end' } as const;
      return readOr(main(ending), () =>
        main(ending, ...projector.ended(native)),
      );
    }
    case 'interrupted':
      return main({ type: 'interrupted' });
    default:
      return unknown;
  }
};

export const project = ({ id, record }: Stored): Message | undefined => {
  const projected = partsOf(record);
  if (projected === undefined || projected.parts.length === 0) return undefined;
  return {
    projection: PROJECTION,
    id,
    session: record.session,
    run: record.run,
    at: record.at,
    ...projected,
  };
};
