import * as AntigravityFake from '@kestack/ai-toolkit/harness/antigravity/fake';
import * as ClaudeFake from '@kestack/ai-toolkit/harness/claude/fake';
import * as CodexFake from '@kestack/ai-toolkit/harness/codex/fake';
import { type Duration, Layer } from 'effect';
import type { Harness } from '../contract/harnesses.ts';
import { FAKE_FOLDERS, type FakeFolders, fakeDisk } from './disk/fake.ts';
import { COMMANDS } from './edges.ts';
import { type FakeGit, fakeGit } from './git/fake.ts';
import { streaming } from './stream.ts';

export interface FakeOptions {
  readonly installed?: ReadonlyArray<Harness>;
  readonly signedOut?: ReadonlyArray<Harness>;
  readonly linger?: Duration.Input;
  readonly folders?: FakeFolders;
  readonly git?: FakeGit;
  readonly long?: number;
}

const LINGER = '2 seconds';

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

export const fakeEdges = (options: FakeOptions = {}) => {
  const installed = options.installed ?? ['claude', 'codex'];
  const signedOut = options.signedOut ?? ['codex'];
  const linger = options.linger ?? LINGER;
  return Layer.mergeAll(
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
    fakeDisk(
      installed.map((harness) => COMMANDS[harness]),
      options.folders ?? FAKE_FOLDERS,
    ),
    (options.git ?? fakeGit()).layer,
  );
};
