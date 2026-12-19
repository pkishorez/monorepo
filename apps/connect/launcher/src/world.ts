import { signIn } from '@kestack/auth-toolkit/fake';
import { cliPlatform } from '@kestack/cli-platform/fake';
import { FakeWorld } from '@kestack/kabuki/fake';
import { stories } from './actor-launcher/stories/index.ts';
import { cloud } from './services/cloud/fake/index.ts';
import { computer } from './services/computer/fake/index.ts';
import { connectProcess } from './services/connect-process/fake/index.ts';

export const world = FakeWorld.make(
  [...cliPlatform, signIn(), cloud, computer, connectProcess],
  { stories },
);
