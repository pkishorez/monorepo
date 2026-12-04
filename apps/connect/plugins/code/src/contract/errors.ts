import { Schema } from 'effect';

const Harness = Schema.Literals(['claude', 'codex', 'antigravity']);

export class HarnessNotReady extends Schema.TaggedError<HarnessNotReady>()(
  'HarnessNotReady',
  { harness: Harness, why: Schema.String },
) {}

export class HarnessNotEnabled extends Schema.TaggedError<HarnessNotEnabled>()(
  'HarnessNotEnabled',
  { harness: Harness },
) {}

export class HarnessFailed extends Schema.TaggedError<HarnessFailed>()(
  'HarnessFailed',
  { harness: Harness, why: Schema.String },
) {}

export class SessionNotFound extends Schema.TaggedError<SessionNotFound>()(
  'SessionNotFound',
  { session: Schema.String },
) {}

export class NotForkable extends Schema.TaggedError<NotForkable>()(
  'NotForkable',
  { session: Schema.String, why: Schema.String },
) {}

export class QuestionNotAsked extends Schema.TaggedError<QuestionNotAsked>()(
  'QuestionNotAsked',
  { session: Schema.String, request: Schema.String },
) {}

export class ProjectNotFound extends Schema.TaggedError<ProjectNotFound>()(
  'ProjectNotFound',
  { project: Schema.String },
) {}

export class FolderNotFound extends Schema.TaggedError<FolderNotFound>()(
  'FolderNotFound',
  { path: Schema.String },
) {}

export class OutsideHome extends Schema.TaggedError<OutsideHome>()(
  'OutsideHome',
  { path: Schema.String },
) {}

export class FolderUnreadable extends Schema.TaggedError<FolderUnreadable>()(
  'FolderUnreadable',
  { path: Schema.String, why: Schema.String },
) {}

export class FolderExists extends Schema.TaggedError<FolderExists>()(
  'FolderExists',
  { path: Schema.String },
) {}

export class InvalidFolderName extends Schema.TaggedError<InvalidFolderName>()(
  'InvalidFolderName',
  { name: Schema.String, why: Schema.String },
) {}

export class GitFailed extends Schema.TaggedError<GitFailed>()('GitFailed', {
  why: Schema.String,
}) {}

export class WhereBlocked extends Schema.TaggedError<WhereBlocked>()(
  'WhereBlocked',
  { why: Schema.String, sessions: Schema.Array(Schema.String) },
) {}

export class SwitchNotConfirmed extends Schema.TaggedError<SwitchNotConfirmed>()(
  'SwitchNotConfirmed',
  { branch: Schema.String, sessions: Schema.Array(Schema.String) },
) {}
