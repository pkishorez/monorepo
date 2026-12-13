import { FakeWorld } from '@kestack/kabuki/fake';
import type { Input } from './actor-cli/index.js';
import { openings } from './actor-cli/stories/index.js';
import { agents } from './services/agents/fake/index.js';
import { chats } from './services/chats/fake/index.js';
import { cloudflared } from './services/cloudflared/fake/index.js';
import { computer } from './services/computer/fake/index.js';
import { control } from './services/control/fake/index.js';
import { door } from './services/door/fake/index.js';
import { heartbeat } from './services/heartbeat/fake/index.js';
import { releases } from './services/releases/fake/index.js';
import { runner } from './services/runner/fake/index.js';
import { secrets } from './services/secrets/fake/index.js';
import { server } from './services/server/fake/index.js';
import { signIn } from './services/sign-in/fake/index.js';
import { store } from './services/store/fake/index.js';
import { target } from './services/target/fake/index.js';

export const fakes = [
  signIn,
  heartbeat,
  cloudflared,
  runner,
  releases,
  server,
  control,
  computer,
  store,
  agents,
  secrets,
  chats,
  door,
  target,
] as const;

export const makeWorld = () =>
  FakeWorld.make([...fakes], { stories: openings });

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
    kind: 'mac',
  },
  settings: {
    heartbeatEvery: 2_000,
    firstRetryAfter: 1_000,
    releasesEvery: 1_000,
    home: '/fake/share/kestack/connect/dev',
    computerSocket: '/fake/run/computer.sock',
    ...settings,
    tunnel: {
      port: 0,
      reachEvery: 5_000,
      rotateKeyEvery: 5 * 60 * 1000,
      ...settings.tunnel,
    },
  },
});
