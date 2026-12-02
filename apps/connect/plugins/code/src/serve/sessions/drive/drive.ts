import { Antigravity } from '@kestack/ai-toolkit/harness/antigravity';
import { Claude } from '@kestack/ai-toolkit/harness/claude';
import { Codex } from '@kestack/ai-toolkit/harness/codex';
import { Effect } from 'effect';
import { Disk } from '../../../edges/disk/contract.ts';
import type { Harness } from '../../../plugin.ts';
import { antigravityDriver } from './antigravity.ts';
import { claudeDriver } from './claude.ts';
import { codexDriver } from './codex.ts';
import type { Driver } from './driver.ts';

export const openDrivers = (
  autoMode: (harness: Harness, model: string) => Effect.Effect<boolean>,
) =>
  Effect.gen(function* () {
    const drivers: Readonly<Record<Harness, Driver>> = {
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

export type Drivers = Effect.Success<ReturnType<typeof openDrivers>>;
