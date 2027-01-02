import type {
  Recording,
  RecordingEntry,
} from '@kestack/ai-toolkit/harness/claude/fake';
import { gets, uses, words } from './recorded.ts';

const JOB = 'builds-site';

const CALL = 'starts-build';

const TITLE = 'Build the site';

const system = (message: object) =>
  ({ message: { type: 'system', ...message } }) as unknown as RecordingEntry;

const running = (tasks: ReadonlyArray<object>) =>
  system({ subtype: 'background_tasks_changed', tasks });

const begins: Recording = {
  name: 'site-build-begins',
  entries: [
    uses(null, CALL, 'Bash', {
      command: 'build site',
      description: TITLE,
      run_in_background: true,
    }),
    running([{ task_id: JOB, task_type: 'local_bash', description: TITLE }]),
    system({
      subtype: 'task_started',
      task_id: JOB,
      tool_use_id: CALL,
      task_type: 'local_bash',
      description: TITLE,
    }),
    gets(null, CALL, words(`Running in the background, as ${JOB}.`)),
  ],
};

const ends: Recording = {
  name: 'site-build-ends',
  entries: [
    system({
      subtype: 'task_notification',
      task_id: JOB,
      status: 'completed',
      summary: TITLE,
    }),
    running([]),
  ],
};

export const siteBuild = [begins, ends];
