import { Schema } from 'effect';
import {
  Builds,
  LocalStatus,
} from '@kestack/connect-contracts/connect-server/for-connect-ui';
import { Actor } from '@kestack/kabuki';
import { AppFiles } from '../../../../../services/app-files/contract/index.ts';
import { LocalApps } from '../../../../../services/local-apps/contract/index.ts';

const Sha256 = Schema.String.annotate({ examples: ['aaaa', 'bbbb'] });

const Why = Schema.String.annotate({ examples: ['pnpm run build failed (1)'] });

const Lines = Schema.Array(Schema.String);

const Now = Schema.Int.annotate({ examples: [1_000, 2_000] });

const Input = { id: Schema.String };

export const LocalAppShape = Actor.define('LocalApp', {
  description:
    'One App built from a folder on this Computer: built once when it is added, and again each time it is reloaded; its last good build stays in use while it builds and when a build fails',
  requires: [AppFiles, LocalApps],
  input: Input,
  props: {
    folder: Schema.String,
    onDisk: Schema.Array(Sha256),
    running: Schema.NullOr(Sha256),
  },
  model: {
    ...Input,
    builds: Builds,
    recoveredAt: Schema.NullOr(Schema.Finite),
  },
  state: {
    Recovering: {},
    Resting: {},
    Building: {
      startedAt: Schema.Finite,
      buildsWith: Schema.NullOr(Schema.String),
      lines: Lines,
    },
  },
  message: {
    Recovered: { builds: Builds, now: Now },
    ReloadAsked: { now: Now },
    StopAsked: {},
    Chosen: { buildsWith: Schema.String },
    LineSaid: { line: Schema.String },
    Built: {
      serverSha256: Sha256,
      uiSha256: Sha256,
      size: Schema.Finite,
      now: Now,
    },
    BuildFailed: { why: Why, now: Now },
    CameBack: { now: Now },
  },
  emits: { Changed: { status: LocalStatus } },
  operations: {
    reload: { result: Schema.Void },
    stop: { result: Schema.Void },
    built: { result: Builds },
  },
});
