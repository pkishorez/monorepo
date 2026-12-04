import { FakeWorld } from '@kestack/kabuki/fake';
import type { Input } from './actor-connect/index.js';
import { cloud } from './services/cloud/fake/index.js';
import { cloudflared } from './services/cloudflared/fake/index.js';
import { computer } from './services/computer/fake/index.js';
import { control } from './services/control/fake/index.js';
import { plugins } from './services/plugins/fake/index.js';
import { registry } from './services/registry/fake/index.js';
import { server } from './services/server/fake/index.js';
import { signIn } from './services/sign-in/fake/index.js';
import { store } from './services/store/fake/index.js';

export const fakes = [
  signIn,
  cloud,
  cloudflared,
  plugins,
  registry,
  server,
  control,
  computer,
  store,
] as const;

export const makeWorld = () => FakeWorld.make([...fakes]);

export const devInput = (
  settings: Partial<Omit<Input['settings'], 'tunnel'>> & {
    readonly tunnel?: Partial<Input['settings']['tunnel']>;
  } = {},
): Input => ({
  connection: {
    name: 'dev',
    computerName: 'Fake-MacBook',
    cloud: 'https://connect.fake',
    version: '0.0.1',
  },
  settings: {
    heartbeatEvery: 2_000,
    firstRetryAfter: 1_000,
    home: '/fake/share/kestack/connect/dev',
    computerSocket: '/fake/run/computer.sock',
    ...settings,
    tunnel: {
      port: 0,
      origins: [],
      reachEvery: 5_000,
      rotateKeyEvery: 5 * 60 * 1000,
      ...settings.tunnel,
    },
  },
});
