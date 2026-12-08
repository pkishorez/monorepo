import { signIn } from '@kestack/auth-toolkit/fake';
import { FakeWorld } from '@kestack/kabuki/fake';
import { stories } from './actor-just-in-case/stories/index.ts';
import { time } from './services/time/fake/index.ts';
import { vault } from './services/vault/fake/index.ts';

export const world = FakeWorld.make([time, signIn(), vault], {
  stories,
  url: '/',
});
