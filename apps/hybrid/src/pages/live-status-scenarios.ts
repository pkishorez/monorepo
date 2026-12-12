import type { LiveStatusInput } from '@kestack/plugin-live-status';

export type ScenarioId =
  | 'long-file'
  | 'five-files'
  | 'unknown-size'
  | 'focus-timer'
  | 'active-threads'
  | 'timers-and-threads'
  | 'mixed-heavy'
  | 'pause-and-fail';

export type ScenarioTag = 'Single' | 'Batch' | 'Mixed' | 'States';

export interface ScenarioSpec {
  readonly id: ScenarioId;
  readonly title: string;
  readonly description: string;
  readonly tag: ScenarioTag;
  readonly durationSeconds: number;
  readonly entryIds: ReadonlyArray<string>;
  readonly frame: (
    step: number,
    totalSteps: number,
    startedAt: number,
  ) => ReadonlyArray<LiveStatusInput>;
}

const MB = 1024 * 1024;

const clamp01 = (value: number) => Math.max(0, Math.min(1, value));

const formatMb = (bytes: number) => `${(bytes / MB).toFixed(1)} MB`;

export const SCENARIOS: ReadonlyArray<ScenarioSpec> = [
  {
    id: 'long-file',
    title: 'Long filename download',
    description:
      'Single file with middle truncation, rolling % and Done finish.',
    tag: 'Single',
    durationSeconds: 10,
    entryIds: ['demo:long-file'],
    frame: (step, total) => {
      const ratio = clamp01(step / total);
      const totalBytes = 50 * MB;
      const current = Math.round(totalBytes * ratio);
      const done = step >= total;
      return [
        {
          id: 'demo:long-file',
          group: 'downloads',
          title: '2026-04_Master_4K_HDR_ProRes_Export_v12.mov',
          subtitle: done
            ? `${formatMb(totalBytes)} saved offline`
            : `${formatMb(current)} of ${formatMb(totalBytes)}`,
          icon: 'download',
          state: done ? 'done' : 'active',
          body: {
            kind: 'progress',
            current,
            total: totalBytes,
            unit: 'bytes',
          },
          deepLink: '/live-status',
        },
      ];
    },
  },
  {
    id: 'five-files',
    title: '5 files downloading',
    description:
      'Grouped batch with aggregate %, top 2 bars and +3 more footer.',
    tag: 'Batch',
    durationSeconds: 10,
    entryIds: [
      'demo:batch-1',
      'demo:batch-2',
      'demo:batch-3',
      'demo:batch-4',
      'demo:batch-5',
    ],
    frame: (step, total) => {
      const t = clamp01(step / total);
      const files = [
        {
          id: 'demo:batch-1',
          name: 'Episode_04_Director_Cut_1080p.mp4',
          mb: 40,
          progress: clamp01(0.18 + t * 0.82),
        },
        {
          id: 'demo:batch-2',
          name: 'Design_System_Walkthrough_Final.mov',
          mb: 32,
          progress: clamp01(0.05 + t * 0.88),
        },
        {
          id: 'demo:batch-3',
          name: 'Keynote_Q4_Recording.mp4',
          mb: 24,
          progress: clamp01(t * 0.72),
        },
        {
          id: 'demo:batch-4',
          name: 'Podcast_Episode_42_Master.wav',
          mb: 22,
          progress: clamp01(t * 0.55),
        },
        {
          id: 'demo:batch-5',
          name: 'Release_Notes_Assets.zip',
          mb: 18,
          progress: clamp01(t * 0.38),
        },
      ];
      return files.map((file) => {
        const totalBytes = file.mb * MB;
        const current = Math.round(totalBytes * file.progress);
        const done = file.progress >= 1;
        return {
          id: file.id,
          group: 'downloads',
          title: file.name,
          subtitle: `${formatMb(current)} of ${formatMb(totalBytes)}`,
          icon: 'download',
          state: done ? 'done' : 'active',
          body: {
            kind: 'progress',
            current,
            total: totalBytes,
            unit: 'bytes',
          },
          deepLink: '/live-status',
        };
      });
    },
  },
  {
    id: 'unknown-size',
    title: 'Unknown file size',
    description: 'Indeterminate stream showing received MB without a total.',
    tag: 'Single',
    durationSeconds: 10,
    entryIds: ['demo:unknown-size'],
    frame: (step, total) => {
      const done = step >= total;
      const current = Math.round((1.4 + step * 2.3) * MB);
      return [
        {
          id: 'demo:unknown-size',
          title: 'Preparing backup archive',
          subtitle: done
            ? `${formatMb(current)} archived`
            : 'Streaming · size unknown',
          icon: 'sync',
          state: done ? 'done' : 'active',
          body: {
            kind: 'progress',
            current,
            total: done ? current : null,
            unit: 'bytes',
          },
          deepLink: '/live-status',
        },
      ];
    },
  },
  {
    id: 'focus-timer',
    title: 'Focus session timer',
    description: 'Native iOS live countdown ticking on the Lock Screen.',
    tag: 'Single',
    durationSeconds: 10,
    entryIds: ['demo:focus-timer'],
    frame: (step, total, startedAt) => {
      const done = step >= total;
      const targetAt = startedAt + (total + 2) * 1000;
      return [
        {
          id: 'demo:focus-timer',
          title: 'Deep work sprint',
          subtitle: done
            ? 'Focus session complete'
            : 'Counting down in Live Status',
          icon: 'timer',
          state: done ? 'done' : 'active',
          body: {
            kind: 'timer',
            mode: 'countdown',
            at: targetAt,
          },
          deepLink: '/live-status',
        },
      ];
    },
  },
  {
    id: 'active-threads',
    title: 'Active threads (3 lines)',
    description: 'Text-only status proving 3 hairline rows fit with zero clip.',
    tag: 'Single',
    durationSeconds: 10,
    entryIds: ['demo:threads'],
    frame: (step, total) => {
      const done = step >= total;
      const remaining = done ? 0 : step < 4 ? 3 : step < 7 ? 2 : 1;
      const lines =
        remaining === 3
          ? [
              'Refactor OPFS resumable download',
              'Dynamic Island hairline layout',
              'Deploy preview worker',
            ]
          : remaining === 2
            ? ['Dynamic Island hairline layout', 'Deploy preview worker']
            : ['Deploy preview worker'];
      return [
        {
          id: 'demo:threads',
          title: 'Active threads',
          subtitle: done
            ? 'All threads finished'
            : remaining === 1
              ? '1 thread running'
              : `${remaining} threads running`,
          icon: 'activity',
          state: done ? 'done' : 'active',
          body: {
            kind: 'status',
            badge: done ? 'Done' : `${remaining} threads`,
            lines,
          },
          deepLink: '/live-status',
        },
      ];
    },
  },
  {
    id: 'timers-and-threads',
    title: '2 Focus timers + Threads',
    description: 'Segmented activity ring + 3 non-progress rows all visible.',
    tag: 'Mixed',
    durationSeconds: 10,
    entryIds: ['demo:mix-timer-1', 'demo:mix-timer-2', 'demo:mix-threads'],
    frame: (step, total, startedAt) => {
      const done = step >= total;
      const threads = step < 5 ? 3 : 2;
      return [
        {
          id: 'demo:mix-timer-1',
          title: 'Deep work sprint',
          subtitle: 'Focus session',
          icon: 'timer',
          state: done ? 'done' : 'active',
          body: {
            kind: 'timer',
            mode: 'countdown',
            at: startedAt + 14 * 60 * 1000,
          },
          deepLink: '/live-status',
        },
        {
          id: 'demo:mix-timer-2',
          title: 'Build cooldown',
          subtitle: 'CI verification',
          icon: 'timer',
          state: done ? 'done' : 'active',
          body: {
            kind: 'timer',
            mode: 'countdown',
            at: startedAt + 3 * 60 * 1000 + 45 * 1000,
          },
          deepLink: '/live-status',
        },
        {
          id: 'demo:mix-threads',
          title: 'Active threads',
          subtitle: `${threads} running`,
          icon: 'activity',
          state: done ? 'done' : 'active',
          body: {
            kind: 'status',
            badge: `${threads} running`,
            lines: ['OPFS file store', 'Live Status widget'],
          },
          deepLink: '/live-status',
        },
      ];
    },
  },
  {
    id: 'mixed-heavy',
    title: 'Mixed heavy load (6 tasks)',
    description: '3 downloads + 2 timers + threads folded with zero clipping.',
    tag: 'Mixed',
    durationSeconds: 10,
    entryIds: [
      'demo:heavy-dl-1',
      'demo:heavy-dl-2',
      'demo:heavy-dl-3',
      'demo:heavy-timer-1',
      'demo:heavy-timer-2',
      'demo:heavy-threads',
    ],
    frame: (step, total, startedAt) => {
      const t = clamp01(step / total);
      const done = step >= total;
      const dl = (id: string, title: string, mb: number, progress: number) => ({
        id,
        group: 'downloads',
        title,
        subtitle: `${formatMb(mb * MB * progress)} of ${mb}.0 MB`,
        icon: 'download' as const,
        state: (progress >= 1 ? 'done' : 'active') as 'done' | 'active',
        body: {
          kind: 'progress' as const,
          current: Math.round(mb * MB * progress),
          total: mb * MB,
          unit: 'bytes' as const,
        },
        deepLink: '/live-status',
      });
      return [
        dl(
          'demo:heavy-dl-1',
          'Episode_04_1080p.mp4',
          40,
          clamp01(0.2 + t * 0.8),
        ),
        dl('demo:heavy-dl-2', 'Design_Tour.mov', 30, clamp01(0.1 + t * 0.75)),
        dl('demo:heavy-dl-3', 'Assets_Pack.zip', 20, clamp01(t * 0.65)),
        {
          id: 'demo:heavy-timer-1',
          title: 'Deep work sprint',
          subtitle: 'Focus session',
          icon: 'timer',
          state: done ? 'done' : 'active',
          body: {
            kind: 'timer',
            mode: 'countdown',
            at: startedAt + 14 * 60 * 1000 + 20 * 1000,
          },
          deepLink: '/live-status',
        },
        {
          id: 'demo:heavy-timer-2',
          title: 'Build cooldown',
          subtitle: 'CI check',
          icon: 'timer',
          state: done ? 'done' : 'active',
          body: {
            kind: 'timer',
            mode: 'countdown',
            at: startedAt + 3 * 60 * 1000 + 45 * 1000,
          },
          deepLink: '/live-status',
        },
        {
          id: 'demo:heavy-threads',
          title: 'Active threads',
          subtitle: '2 running',
          icon: 'activity',
          state: done ? 'done' : 'active',
          body: {
            kind: 'status',
            badge: '2 running',
            lines: ['Sync worker', 'Indexer'],
          },
          deepLink: '/live-status',
        },
      ];
    },
  },
  {
    id: 'pause-and-fail',
    title: 'Pause & partial failure',
    description: 'Row-level coral failure and amber pause inside one batch.',
    tag: 'States',
    durationSeconds: 10,
    entryIds: ['demo:state-1', 'demo:state-2', 'demo:state-3'],
    frame: (step, total) => {
      const t = clamp01(step / total);
      const p1 = clamp01(0.15 + t * 0.85);
      const p2 = clamp01(Math.min(0.36, 0.08 + t * 0.8));
      const failed2 = step >= 4;
      const paused3 = step >= 3 && step < 7;
      const p3 =
        step < 3
          ? clamp01(0.1 + step * 0.1)
          : step < 7
            ? 0.4
            : clamp01(0.4 + (step - 6) * 0.15);
      return [
        {
          id: 'demo:state-1',
          group: 'downloads',
          title: 'Podcast_Ep_12.mp3',
          subtitle:
            p1 >= 1 ? '30.0 MB saved' : `${formatMb(30 * MB * p1)} of 30.0 MB`,
          icon: 'download',
          state: p1 >= 1 ? 'done' : 'active',
          body: {
            kind: 'progress',
            current: Math.round(30 * MB * p1),
            total: 30 * MB,
            unit: 'bytes',
          },
          deepLink: '/live-status',
        },
        {
          id: 'demo:state-2',
          group: 'downloads',
          title: 'Keynote_Backup.mov',
          subtitle: failed2
            ? 'Connection lost at 36%'
            : `${formatMb(60 * MB * p2)} of 60.0 MB`,
          icon: 'download',
          state: failed2 ? 'failed' : 'active',
          body: {
            kind: 'progress',
            current: Math.round(60 * MB * p2),
            total: 60 * MB,
            unit: 'bytes',
          },
          deepLink: '/live-status',
        },
        {
          id: 'demo:state-3',
          group: 'downloads',
          title: 'Design_Assets.zip',
          subtitle: paused3
            ? 'Paused · resumable'
            : `${formatMb(25 * MB * p3)} of 25.0 MB`,
          icon: 'download',
          state: paused3 ? 'paused' : p3 >= 1 ? 'done' : 'active',
          body: {
            kind: 'progress',
            current: Math.round(25 * MB * p3),
            total: 25 * MB,
            unit: 'bytes',
          },
          deepLink: '/live-status',
        },
      ];
    },
  },
];

export const ALL_DEMO_IDS: ReadonlyArray<string> = SCENARIOS.flatMap(
  (scenario) => scenario.entryIds,
);

export const scenarioById = (id: string): ScenarioSpec | undefined =>
  SCENARIOS.find((scenario) => scenario.id === id);
