import { signIn as signInFake } from '@kestack/auth-toolkit/fake';
import { cloudServer } from '@kestack/connect-cloud-server/fake';
import { net } from '@kestack/rpc-toolkit/rpc/fake';

export const CLOUD = 'http://cloud.test';

export const line = { host: new URL(CLOUD).hostname };

export const signIn = signInFake();

export const cloud = cloudServer({ addresses: [CLOUD] });

export { net };
export { downloads } from '@kestack/plugin-downloads/fake';
export { voice } from '@kestack/plugin-voice/fake';
export { connectPage } from '../services/connect-ui-page/fake/index.ts';
export { page } from '../services/page/fake/index.ts';
export { ada, grace } from './people.ts';
