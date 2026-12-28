import type { SDKMessage } from '@anthropic-ai/claude-agent-sdk';
import type { Job } from '../contract/index.js';

export interface Tasks {
  readonly hear: (message: SDKMessage) => void;
  readonly running: () => boolean;
  readonly stopAll: () => void;
}

const KINDS: Readonly<Record<string, Job['kind']>> = {
  local_bash: 'command',
  local_agent: 'agent',
};

export const makeTasks = (tell: (job: Job) => void): Tasks => {
  const known = new Map<string, Job>();
  const jobs = new Map<string, Job>();
  const endings = new Map<string, Job['status']>();
  let background: ReadonlySet<string> = new Set();

  const settle = (id: string, status: Job['status']) => {
    const job = jobs.get(id);
    if (job === undefined) return;
    jobs.delete(id);
    known.delete(id);
    endings.delete(id);
    tell({ ...job, status });
  };

  const compare = () => {
    for (const id of background) {
      const job = known.get(id);
      if (job === undefined || jobs.has(id)) continue;
      jobs.set(id, job);
      tell(job);
    }
    for (const id of jobs.keys())
      if (!background.has(id)) settle(id, endings.get(id) ?? 'completed');
  };

  return {
    hear: (message) => {
      if (message.type !== 'system') return;
      switch (message.subtype) {
        case 'task_started':
          known.set(message.task_id, {
            id: message.task_id,
            kind: KINDS[message.task_type ?? ''] ?? 'other',
            title: message.description,
            ...(message.tool_use_id === undefined
              ? {}
              : { call: message.tool_use_id }),
            status: 'running',
          });
          compare();
          return;
        case 'task_notification':
          if (jobs.has(message.task_id))
            endings.set(message.task_id, message.status);
          else known.delete(message.task_id);
          return;
        case 'background_tasks_changed':
          background = new Set(message.tasks.map((task) => task.task_id));
          compare();
          return;
        default:
          return;
      }
    },
    running: () => background.size > 0,
    stopAll: () => {
      background = new Set();
      for (const id of jobs.keys()) settle(id, 'stopped');
      known.clear();
    },
  };
};
