import * as AntigravityFake from '@kestack/ai-toolkit/harness/antigravity/fake';
import * as ClaudeFake from '@kestack/ai-toolkit/harness/claude/fake';
import * as CodexFake from '@kestack/ai-toolkit/harness/codex/fake';
import { type Duration, Layer } from 'effect';
import type { Harness } from '../../../../plugin.ts';
import { streaming } from './stream.ts';

const claudeSignedOut: ClaudeFake.Answers = {
  ...ClaudeFake.answers,
  initialization: { ...ClaudeFake.answers.initialization, account: {} },
  usage: {
    ...ClaudeFake.answers.usage,
    subscription_type: null,
    rate_limits_available: false,
  },
};

const codexSignedOut: CodexFake.Answers = {
  ...CodexFake.answers,
  'account/read': {
    account: null,
    requiresOpenaiAuth: true,
    workspaceRouting: null,
  },
};

export const fakeHarnesses = (
  linger: Duration.Input,
  signedOut: ReadonlyArray<Harness>,
) =>
  Layer.mergeAll(
    ClaudeFake.layer({
      linger,
      recordings: [...ClaudeFake.recordings, streaming],
      ...(signedOut.includes('claude') ? { answers: claudeSignedOut } : {}),
    }),
    CodexFake.layer({
      linger,
      ...(signedOut.includes('codex') ? { answers: codexSignedOut } : {}),
    }),
    AntigravityFake.layer({ linger }),
  );
