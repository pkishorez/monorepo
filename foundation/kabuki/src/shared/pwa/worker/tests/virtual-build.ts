import {
  BuildId,
  resolvePwaConfig,
  type WorkerBuildInfo,
  workerConfigOf,
} from '../../build/index.ts';

const info: WorkerBuildInfo = {
  buildId: BuildId.make('test-build'),
  precache: [{ url: '/assets/app.js', revision: 'app-1', bytes: 1 }],
  config: workerConfigOf(resolvePwaConfig({ name: 'App' })),
};

export default info;
