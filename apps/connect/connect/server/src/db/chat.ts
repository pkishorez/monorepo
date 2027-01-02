import { Schema } from 'effect';
import { SessionSchema } from '@kestack/ai-toolkit/projection';
import {
  ChatPrompt,
  ChatSettings,
  Effort,
} from '@kestack/connect-contracts/connect-server/for-connect-ui';
import { EntityESchema } from '@kestack/std-toolkit/eschema';

const SessionBefore = Schema.Struct({
  ...SessionSchema.fields,
  harness: Schema.Literals(['claude', 'codex', 'opencode', 'antigravity']),
});

const PromptBefore = Schema.Struct({
  promptId: Schema.String,
  text: Schema.String,
  at: Schema.Finite,
  due: Schema.NullOr(Schema.Finite),
});

const ModelBefore = {
  model: Schema.NullOr(Schema.String),
  effort: Schema.NullOr(Effort),
};

const PaceBefore = { speed: Schema.NullOr(Schema.String) };

const SettingsBefore = Schema.Union([
  Schema.Struct({
    _tag: Schema.Literal('Claude'),
    ...ModelBefore,
    ...PaceBefore,
  }),
  Schema.Struct({
    _tag: Schema.Literal('Codex'),
    ...ModelBefore,
    ...PaceBefore,
    webSearch: Schema.NullOr(Schema.Boolean),
  }),
  Schema.Struct({ _tag: Schema.Literal('Antigravity'), ...ModelBefore }),
]);

const promptNow = ({
  due: _due,
  ...kept
}: typeof PromptBefore.Type): ChatPrompt => ({ ...kept, files: [] });

const sessionNow = (session: typeof SessionBefore.Type | null) => {
  if (session === null) return null;
  const { harness, ...kept } = session;
  return harness === 'claude' || harness === 'opencode'
    ? { ...kept, harness }
    : null;
};

const settingsNow = (
  settings: typeof SettingsBefore.Type | null,
): ChatSettings => ({
  model: settings?.model ?? null,
  effort: settings?.effort ?? null,
  speed:
    settings === null || settings._tag === 'Antigravity'
      ? null
      : settings.speed,
});

export const ChatRecord = EntityESchema.make('Chat', 'chatId', {
  list: Schema.Literal('all'),
  title: Schema.String,
  agentId: Schema.String,
  startedAt: Schema.Finite,
  saidAt: Schema.Finite,
  removedAt: Schema.NullOr(Schema.Finite),
  prompts: Schema.Array(PromptBefore),
  begun: Schema.NullOr(PromptBefore),
  session: Schema.NullOr(SessionBefore),
  problem: Schema.NullOr(Schema.String),
  without: Schema.Array(Schema.String),
})
  .evolve('v2', { settings: Schema.NullOr(SettingsBefore) }, (before) => ({
    ...before,
    settings: null,
  }))
  .evolve(
    'v3',
    {
      without: null,
      session: Schema.NullOr(SessionSchema),
      settings: ChatSettings,
    },
    ({ without: _without, session, settings, ...kept }) => ({
      ...kept,
      session: sessionNow(session),
      settings: settingsNow(settings),
    }),
  )
  .evolve(
    'v4',
    {
      prompts: Schema.Array(ChatPrompt),
      begun: Schema.NullOr(ChatPrompt),
      without: Schema.Array(Schema.String),
    },
    ({ prompts, begun, ...kept }) => ({
      ...kept,
      prompts: prompts.map(promptNow),
      begun: begun === null ? null : promptNow(begun),
      without: [],
    }),
  )
  .evolve('v5', { archivedAt: Schema.NullOr(Schema.Finite) }, (before) => ({
    ...before,
    archivedAt: null,
  }))
  .build();

export type ChatRecord = typeof ChatRecord.Type;
