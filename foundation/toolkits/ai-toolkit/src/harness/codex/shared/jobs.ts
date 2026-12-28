import { Effect } from 'effect';
import type { Job, ServerNotification, TurnStatus } from '../contract/index.ts';
import type { Connection } from './driver.ts';

interface Command {
  readonly thread: string;
  readonly processId: string | null;
}

interface Agent {
  readonly turn: string;
}

interface Named {
  readonly call: string;
  readonly title: string;
}

export interface Jobs {
  readonly hear: (message: ServerNotification) => Effect.Effect<void>;
  readonly startAgents: Effect.Effect<void>;
  readonly startCommands: Effect.Effect<void>;
  readonly running: () => boolean;
  readonly stop: (job: string) => Effect.Effect<boolean>;
  readonly stopAll: Effect.Effect<void>;
}

const LIST_WAIT = '5 seconds';

const endings: Record<TurnStatus, Job['status']> = {
  completed: 'completed',
  interrupted: 'stopped',
  failed: 'failed',
  inProgress: 'failed',
};

const lastOf = (path: string): string => path.split('/').at(-1) ?? path;

export const makeJobs = (
  main: string,
  connection: Connection,
  busy: () => boolean,
  tell: (job: Job) => Effect.Effect<void>,
): Jobs => {
  const commands = new Map<string, Command>();
  const agents = new Map<string, Agent>();
  const names = new Map<string, Named>();
  const jobs = new Map<string, Job>();

  const start = (job: Job) =>
    Effect.suspend(() => {
      if (jobs.has(job.id)) return Effect.void;
      jobs.set(job.id, job);
      return tell(job);
    });

  const end = (id: string, status: Job['status']) =>
    Effect.suspend(() => {
      const job = jobs.get(id);
      if (job === undefined) return Effect.void;
      jobs.delete(id);
      return tell({ ...job, status });
    });

  const startCommands = (thread: string) =>
    Effect.gen(function* () {
      const open = [...commands].filter(
        ([id, command]) => command.thread === thread && !jobs.has(id),
      );
      if (open.length === 0) return;
      const answer = yield* connection
        .request('thread/backgroundTerminals/list', { threadId: thread })
        .pipe(
          Effect.timeoutOption(LIST_WAIT),
          Effect.catch(() => Effect.succeedNone),
        );
      if (answer._tag === 'None') return;
      const listed = new Map(
        answer.value.data.map((one) => [one.itemId, one] as const),
      );
      for (const [id] of open) {
        if (!commands.has(id) || jobs.has(id)) continue;
        const terminal = listed.get(id);
        if (terminal === undefined) {
          commands.delete(id);
          continue;
        }
        commands.set(id, { thread, processId: terminal.processId });
        yield* start({
          id,
          kind: 'command',
          title: terminal.command,
          call: id,
          status: 'running',
        });
      }
    });

  const startAgents = Effect.suspend(() =>
    busy()
      ? Effect.void
      : Effect.forEach(
          [...agents.keys()],
          (thread) => {
            const name = names.get(thread);
            return start({
              id: thread,
              kind: 'agent',
              title: name?.title ?? 'Subagent',
              ...(name === undefined ? {} : { call: name.call }),
              status: 'running',
            });
          },
          { discard: true },
        ),
  );

  return {
    hear: (message) =>
      Effect.gen(function* () {
        switch (message.method) {
          case 'item/started': {
            const { item, threadId } = message.params;
            if (item.type === 'commandExecution')
              commands.set(item.id, {
                thread: threadId,
                processId: item.processId,
              });
            if (item.type === 'subAgentActivity' && item.kind === 'started')
              names.set(item.agentThreadId, {
                call: item.id,
                title: lastOf(item.agentPath),
              });
            return;
          }
          case 'item/completed': {
            const { item } = message.params;
            if (item.type !== 'commandExecution') return;
            commands.delete(item.id);
            yield* end(
              item.id,
              item.exitCode === 0
                ? 'completed'
                : item.exitCode === null
                  ? 'stopped'
                  : 'failed',
            );
            return;
          }
          case 'turn/started': {
            const { threadId, turn } = message.params;
            if (threadId === main) return;
            agents.set(threadId, { turn: turn.id });
            yield* startAgents;
            return;
          }
          case 'turn/completed': {
            const { threadId, turn } = message.params;
            if (threadId === main) return;
            agents.delete(threadId);
            yield* Effect.forkDetach(startCommands(threadId));
            yield* end(threadId, endings[turn.status]);
            return;
          }
          default:
            return;
        }
      }),
    startAgents,
    startCommands: startCommands(main),
    running: () => jobs.size > 0,
    stop: (id) =>
      Effect.gen(function* () {
        const job = jobs.get(id);
        if (job === undefined) return false;
        const command = commands.get(id);
        const agent = agents.get(id);
        const stopped =
          command !== undefined && command.processId !== null
            ? yield* connection
                .request('thread/backgroundTerminals/terminate', {
                  threadId: command.thread,
                  processId: command.processId,
                })
                .pipe(
                  Effect.map((answer) => answer.terminated),
                  Effect.catch(() => Effect.succeed(false)),
                )
            : agent !== undefined &&
              (yield* connection
                .request('turn/interrupt', {
                  threadId: id,
                  turnId: agent.turn,
                })
                .pipe(
                  Effect.as(true),
                  Effect.catch(() => Effect.succeed(false)),
                ));
        if (stopped) yield* end(id, 'stopped');
        return stopped;
      }),
    stopAll: Effect.suspend(() => {
      commands.clear();
      agents.clear();
      return Effect.forEach([...jobs.keys()], (id) => end(id, 'stopped'), {
        discard: true,
      });
    }),
  };
};
