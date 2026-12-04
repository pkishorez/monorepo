import { Antigravity } from '@kestack/ai-toolkit/harness/antigravity';
import { Claude } from '@kestack/ai-toolkit/harness/claude';
import { Codex } from '@kestack/ai-toolkit/harness/codex';
import { Effect } from 'effect';
import type { Harness } from '../../../../../contract/index.ts';
import { Disk } from '../../../disk/contract/index.ts';
import type { Drivers } from '../../contract/index.ts';
import { antigravityDriver } from './antigravity.ts';
import { claudeDriver } from './claude.ts';
import { codexDriver } from './codex.ts';

export const openDrivers = (
  autoMode: (harness: Harness, model: string) => Effect.Effect<boolean>,
) =>
  Effect.gen(function* () {
    const drivers: Drivers = {
      claude: claudeDriver(
        yield* Claude,
        (model) => autoMode('claude', model),
        yield* Disk,
      ),
      codex: codexDriver(yield* Codex),
      antigravity: antigravityDriver(yield* Antigravity),
    };
    return drivers;
  });
