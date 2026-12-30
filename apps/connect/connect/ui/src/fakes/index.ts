import { cloudServer } from '@kestack/connect-cloud-server/fake';
import { cloudUi as cloudUiFake } from '../services/cloud-ui/fake/index.ts';
import { ada } from './people.ts';
import { apps } from './pretend-app.ts';

export const CLOUD = 'http://cloud.test';

export const CLOUD_FROM_COMPUTERS = 'http://computers.cloud.test';

export const macbook = {
  name: 'Ada-MacBook',
  machine: 'ada-macbook',
  launcher: '10.0.0.2',
  address: '10.0.0.3',
};

export const cloud = cloudServer({
  addresses: [CLOUD, CLOUD_FROM_COMPUTERS],
  apps,
});

export const cloudUi = cloudUiFake({ cloud: CLOUD, email: ada.email });

export { computer, launcherLayer } from './computer.ts';
export { downloads } from '@kestack/plugin-downloads/fake';
export { net } from '@kestack/rpc-toolkit/rpc/fake';
export { address } from '../services/address/fake/index.ts';
export { appFrames } from '../services/app-frames/fake/index.ts';
export { screenEdges } from '../services/screen-edges/fake/index.ts';
