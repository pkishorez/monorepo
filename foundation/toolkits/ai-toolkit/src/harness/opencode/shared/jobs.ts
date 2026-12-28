import type { Event, Job, SessionID } from '../contract/index.js';

type Updated = Extract<
  Event,
  { readonly type: 'experimental.job.updated' }
>['data']['info'];

export interface Jobs {
  readonly hear: (event: Event) => Job | undefined;
  readonly running: () => ReadonlyArray<Job>;
  readonly stopAll: () => ReadonlyArray<Job>;
}

const kinds: Readonly<Record<string, Job['kind']>> = {
  shell: 'command',
  subagent: 'agent',
};

const statuses: Record<Updated['status'], Job['status']> = {
  running: 'running',
  completed: 'completed',
  error: 'failed',
  cancelled: 'stopped',
};

export const makeJobs = (id: SessionID): Jobs => {
  const calls = new Map<unknown, string>();
  const jobs = new Map<string, Job>();

  const update = (info: Updated): Job | undefined => {
    const known = jobs.get(info.id);
    const status = statuses[info.status];
    if (status !== 'running') {
      if (known === undefined) return undefined;
      jobs.delete(info.id);
      return { ...known, status };
    }
    if (known !== undefined) return undefined;
    const call = calls.get(info.id);
    const job: Job = {
      id: info.id,
      kind: kinds[info.kind] ?? 'other',
      title: info.title ?? info.kind,
      ...(call === undefined ? {} : { call }),
      status,
    };
    jobs.set(info.id, job);
    return job;
  };

  return {
    hear: (event) => {
      if (event.type === 'session.tool.progress') {
        const { metadata } = event.data;
        const started = metadata['shellID'] ?? metadata['sessionID'];
        if (started !== undefined) calls.set(started, event.data.id);
        return undefined;
      }
      return event.type === 'experimental.job.updated' &&
        event.data.info.sessionID === id
        ? update(event.data.info)
        : undefined;
    },
    running: () => [...jobs.values()],
    stopAll: () => {
      const stopped = [...jobs.values()].map((job): Job => ({
        ...job,
        status: 'stopped',
      }));
      jobs.clear();
      return stopped;
    },
  };
};
