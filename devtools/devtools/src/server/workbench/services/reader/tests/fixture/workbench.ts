import { app, workbench } from '@kestack/workbench';

const cloud = app({
  run: { folder: 'cloud', command: 'pnpm dev', serves: true },
});

const launcher = app({
  run: {
    folder: 'launcher',
    build: 'pnpm build',
    command: 'tsx src/main.ts --env local --foreground',
    serves: true,
  },
  takes: { CLOUD_URL: cloud.url },
  instances: { many: { state: 'KESTACK_HOME' } },
});

export default workbench({ cloud, launcher });
