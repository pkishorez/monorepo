import type { InitOf, InstanceOf, UpdatesOf } from '@kestack/kabuki/types';
import { HARNESSES, type Harness, MODELS } from '../../../contract/index.ts';
import { finish, keepPrompt } from './commands.ts';
import {
  type Answer,
  type CodeShape,
  type Prompt,
  type Turn,
  unready,
} from './shared/index.ts';

type Model = InstanceOf<typeof CodeShape>['model'];

export const RESUMED = [
  'Code stopped on this Computer while your last turn ran, possibly in the middle of a tool call.',
  'Nothing of it is running now. Check what it changed before you repeat anything, then continue.',
].join('\n');

const resumed: Prompt = { text: RESUMED, images: [], files: [], resumed: true };

const merged = (prompts: ReadonlyArray<Prompt>): Prompt => ({
  text: prompts.map(({ text }) => text).join('\n\n'),
  images: prompts.flatMap(({ images }) => images),
  files: prompts.flatMap(({ files }) => files),
  resumed: false,
});

const fresh = (harness: Harness, ask: string | null, prompt: Prompt): Turn => ({
  harness,
  ask,
  prompt,
  record: null,
  native: null,
  steers: [],
  taken: 0,
  waiting: [],
  cancelling: false,
  status: 'completed',
  read: false,
  steersRead: 0,
  finishing: false,
  asked: [],
});

const checking = (round: number, models: Model['found']) =>
  Object.fromEntries(
    HARNESSES.map((harness) => [
      harness,
      {
        found: { _tag: 'Checking' as const },
        models: models[harness]?.models ?? MODELS[harness],
        round,
      },
    ]),
  ) as Model['found'];

export const init: InitOf<typeof CodeShape> = () => ({
  model: {
    enabled: [],
    found: checking(0, {} as Model['found']),
    round: 0,
    turns: {},
    answers: {},
    claims: {},
    sessionsAt: 0,
    projectsAt: 0,
    written: {},
  },
  state: { _tag: 'Opening' },
});

const withTurn = (
  turns: Model['turns'],
  session: string,
  turn: Turn | null,
): Model['turns'] => {
  const { [session]: _, ...others } = turns;
  return turn === null ? others : { ...others, [session]: turn };
};

const answering = (
  answers: Model['answers'],
  ask: string | null,
  change: (answer: Answer) => Answer,
): Model['answers'] => {
  if (ask === null) return answers;
  const now = answers[ask];
  return now === undefined ? answers : { ...answers, [ask]: change(now) };
};

const begun =
  (change: Partial<Extract<Answer, { _tag: 'Begun' }>>) =>
  (answer: Answer): Answer =>
    answer._tag === 'Begun' ? { ...answer, ...change } : answer;

const changing = (
  model: Model,
  session: string,
  change: (turn: Turn) => Partial<Turn>,
) => {
  const turn = model.turns[session];
  return turn === undefined
    ? {}
    : {
        model: {
          turns: withTurn(model.turns, session, { ...turn, ...change(turn) }),
        },
      };
};

const beginning = (
  model: Model,
  session: string,
  harness: Harness,
  ask: string | null,
  prompt: Prompt,
) => ({
  turns: withTurn(model.turns, session, fresh(harness, ask, prompt)),
  command: keepPrompt({ session, prompt }),
});

const isDone = (turn: Turn) =>
  turn.read &&
  !turn.finishing &&
  (turn.native === null || turn.steersRead >= turn.steers.length);

const settled = (model: Model, session: string, turn: Turn) => {
  if (!isDone(turn))
    return { model: { turns: withTurn(model.turns, session, turn) } };
  const answers = answering(model.answers, turn.ask, begun({ finished: true }));
  const left = [...turn.steers.slice(turn.taken), ...turn.waiting];
  if (left.length > 0) {
    const next = beginning(model, session, turn.harness, null, merged(left));
    return { model: { turns: next.turns, answers }, command: next.command };
  }
  return {
    model: {
      turns: withTurn(model.turns, session, { ...turn, finishing: true }),
      answers,
    },
    command: finish({ session, status: turn.status, why: null }),
  };
};

const bump = (counts: Model['written'], key: string) => ({
  ...counts,
  [key]: (counts[key] ?? 0) + 1,
});

const abandoned = (model: Model, session: string, why: string) => {
  const turn = model.turns[session];
  if (turn === undefined || turn.finishing) return { model, command: [] };
  return {
    model: {
      ...model,
      turns: withTurn(model.turns, session, {
        ...turn,
        steers: turn.steers.slice(0, turn.taken),
        waiting: [],
        status: 'failed' as const,
        finishing: true,
      }),
      answers: answering(
        model.answers,
        turn.ask,
        begun(
          turn.native === null
            ? { failed: why, finished: true }
            : { finished: true },
        ),
      ),
    },
    command: [finish({ session, status: 'failed', why })],
  };
};

const abandonedOn = (model: Model, harness: Harness, why: string) =>
  Object.entries(model.turns)
    .filter(([, turn]) => turn.harness === harness && turn.record !== null)
    .reduce(
      (done, [session]) => {
        const next = abandoned(done.model, session, why);
        return {
          model: next.model,
          command: [...done.command, ...next.command],
        };
      },
      { model, command: [] as ReturnType<typeof abandoned>['command'] },
    );

export const openingUpdates: UpdatesOf<typeof CodeShape, 'Opening'> = {
  Opened: ({ enabled, resumes }, { model }) => {
    let turns = model.turns;
    const commands = resumes.map(({ session, harness }) => {
      const next = beginning(
        { ...model, turns },
        session,
        harness,
        null,
        resumed,
      );
      turns = next.turns;
      return next.command;
    });
    return {
      state: { _tag: 'Open' },
      model: { enabled: [...enabled], turns },
      command: commands,
    };
  },
  OpenFailed: ({ why }) => ({ state: { _tag: 'Failed', why } }),
};

export const updates: UpdatesOf<typeof CodeShape> = {
  Found: ({ harness, found, models, round }, { model }) => {
    if (round !== model.round) return {};
    const now = {
      ...model,
      found: { ...model.found, [harness]: { found, models, round } },
    };
    const why = unready(now, harness);
    return why === null ? { model: now } : abandonedOn(now, harness, why);
  },
  CheckAsked: (_, { model }) => ({
    model: {
      round: model.round + 1,
      found: checking(model.round + 1, model.found),
    },
  }),
  EnabledSet: ({ harness, enabled }, { model }) => ({
    model: {
      enabled: enabled
        ? [...model.enabled.filter((each) => each !== harness), harness]
        : model.enabled.filter((each) => each !== harness),
    },
  }),
  Prompted: ({ ask, session, harness, prompt }, { model }) => {
    const turn = model.turns[session];
    if (turn === undefined) {
      const next = beginning(model, session, harness, ask, prompt);
      return {
        model: {
          turns: next.turns,
          answers:
            ask === null
              ? model.answers
              : { ...model.answers, [ask]: { _tag: 'Pending' } },
        },
        command: next.command,
      };
    }
    const joined =
      ask === null
        ? model.answers
        : { ...model.answers, [ask]: { _tag: 'Joined' as const } };
    const waits = turn.cancelling || turn.finishing;
    return {
      model: {
        turns: withTurn(model.turns, session, {
          ...turn,
          ...(waits
            ? { waiting: [...turn.waiting, prompt] }
            : { steers: [...turn.steers, prompt] }),
        }),
        answers: joined,
      },
    };
  },
  PromptKept: ({ session, record }, { model }) => {
    const turn = model.turns[session];
    if (turn === undefined) return {};
    const kept = {
      ...model,
      turns: withTurn(model.turns, session, { ...turn, record }),
      answers:
        turn.ask === null || model.answers[turn.ask] === undefined
          ? model.answers
          : {
              ...model.answers,
              [turn.ask]: {
                _tag: 'Begun' as const,
                record,
                native: null,
                failed: null,
                finished: false,
              },
            },
      written: bump(model.written, session),
      sessionsAt: model.sessionsAt + 1,
    };
    const why = unready(kept, turn.harness);
    return why === null ? { model: kept } : abandoned(kept, session, why);
  },
  Started: ({ session, native }, { model }) => {
    const turn = model.turns[session];
    if (turn === undefined) return {};
    return {
      model: {
        turns: withTurn(model.turns, session, { ...turn, native }),
        answers: answering(model.answers, turn.ask, begun({ native })),
      },
    };
  },
  Refused: ({ session, why }, { model }) => {
    const turn = model.turns[session];
    if (turn === undefined) return {};
    return {
      model: {
        answers: answering(model.answers, turn.ask, begun({ failed: why })),
      },
    };
  },
  Ended: ({ session, status }, { model }) =>
    changing(model, session, () => ({ status })),
  SteerTaken: ({ session }, { model }) =>
    changing(model, session, ({ taken }) => ({ taken: taken + 1 })),
  TurnRead: ({ session }, { model }) => {
    const turn = model.turns[session];
    return turn === undefined
      ? {}
      : settled(model, session, { ...turn, read: true });
  },
  SteerRead: ({ session }, { model }) => {
    const turn = model.turns[session];
    return turn === undefined
      ? {}
      : settled(model, session, {
          ...turn,
          steersRead: turn.steersRead + 1,
        });
  },
  Asked: ({ session, ids }, { model }) =>
    changing(model, session, () => ({ asked: [...ids] })),
  Finished: ({ session }, { model }) => {
    const turn = model.turns[session];
    const sessionsAt = model.sessionsAt + 1;
    if (turn === undefined) return { model: { sessionsAt } };
    if (turn.waiting.length === 0)
      return {
        model: { turns: withTurn(model.turns, session, null), sessionsAt },
      };
    const next = beginning(
      model,
      session,
      turn.harness,
      null,
      merged(turn.waiting),
    );
    return { model: { turns: next.turns, sessionsAt }, command: next.command };
  },
  StopAsked: ({ session }, { model }) =>
    changing(model, session, (turn) =>
      turn.finishing ? {} : { cancelling: true },
    ),
  Collected: ({ ask }, { model }) => {
    const { [ask]: _, ...answers } = model.answers;
    return { model: { answers } };
  },
  Claimed: ({ key, ask }, { model }) => ({
    model: {
      claims: { ...model.claims, [key]: [...(model.claims[key] ?? []), ask] },
    },
  }),
  Released: ({ key, ask }, { model }) => {
    const { [key]: held = [], ...others } = model.claims;
    const left = held.filter((each) => each !== ask);
    return {
      model: {
        claims: left.length === 0 ? others : { ...others, [key]: left },
      },
    };
  },
  Wrote: ({ session }, { model }) => ({
    model: { written: bump(model.written, session) },
  }),
  SessionsChanged: (_, { model }) => ({
    model: { sessionsAt: model.sessionsAt + 1 },
  }),
  ProjectsChanged: (_, { model }) => ({
    model: { projectsAt: model.projectsAt + 1 },
  }),
};
