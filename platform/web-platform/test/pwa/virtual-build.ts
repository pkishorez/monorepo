import { BuildId } from '../../src/app/pwa/shared/build/index.js';
import {
  resolvePwaConfig,
  type WorkerBuildInfo,
  workerConfigOf,
} from '../../src/app/pwa/shared/config/index.js';

const info: WorkerBuildInfo = {
  buildId: BuildId.make('test-build'),
  precache: [{ url: '/assets/app.js', revision: 'app-1' }],
  config: workerConfigOf(resolvePwaConfig({ name: 'App' })),
};

export default info;
