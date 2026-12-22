import { app, workbench } from '@kestack/workbench';

const cloud = app({ folder: 'cloud', command: 'pnpm start', serves: true });

const launcher = app({
  folder: 'launcher',
  build: 'pnpm build',
  command: 'pnpm start',
  env: { CLOUD_URL: cloud.url },
  data: { env: 'KESTACK_HOME' },
  instances: 'many-per-worktree',
});

export default workbench({ connect: { cloud, launcher } });
