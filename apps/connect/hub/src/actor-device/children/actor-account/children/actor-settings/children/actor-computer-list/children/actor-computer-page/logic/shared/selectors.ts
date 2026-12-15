import type { ReplicaResult, ReplicaSyncError } from '@kestack/replica-toolkit';
import type { InstanceOf } from '@kestack/kabuki/types';
import {
  type Effort,
  type KeyChecked,
  type KeyInfo,
  type ModelChoice,
  type ModelInfo,
  type Provider,
  type ProviderState,
  sameModel,
} from '@kestack/connect-plugin-contract/shared';
import { keyTitleOf } from '../../../../../../../../logic/shared/index.ts';
import type { Unreached } from '../../../../../../../../../../../replica/index.ts';
import type { ComputerPageShape, Slip } from './shape.ts';

type Asked<A> = ReplicaResult<
  { readonly said: A },
  Unreached | ReplicaSyncError
>;

interface Entry<A> {
  readonly value: Asked<A>;
}

type Self = Pick<InstanceOf<typeof ComputerPageShape>, 'model' | 'props'> & {
  readonly data: {
    readonly providers: Entry<ReadonlyArray<ProviderState>>;
    readonly models: Entry<ReadonlyArray<ModelChoice>>;
    readonly keys: Entry<ReadonlyArray<KeyInfo>>;
  };
};

const valueOf = <A>(result: Asked<A>): A | null =>
  result._tag === 'Pending' ? null : (result.value?.said ?? null);

const isFetching = (result: Asked<unknown>) =>
  result._tag !== 'Pending' && result.fetching;

const unreachedOf = (result: Asked<unknown>): Unreached | null => {
  if (result._tag !== 'Failure') return null;
  const { error } = result;
  return error._tag === 'Unreached'
    ? error
    : { _tag: 'Unreached', why: error.message, tooOld: false };
};

export const providersOf = ({ data }: Pick<Self, 'data'>) =>
  valueOf(data.providers.value);

export const modelsOf = ({ data }: Pick<Self, 'data'>) =>
  valueOf(data.models.value);

export const keysOf = ({ data }: Pick<Self, 'data'>) =>
  valueOf(data.keys.value);

const TITLES: Record<Provider, string> = {
  claude: 'Claude Code',
  codex: 'Codex',
  opencode: 'OpenCode',
  antigravity: 'Antigravity',
};

export interface AgentHint {
  readonly text: string;
  readonly command: string | null;
  readonly link: { readonly url: string; readonly label: string } | null;
}

const said = (
  text: string,
  more: Partial<Pick<AgentHint, 'command' | 'link'>> = {},
): AgentHint => ({
  text,
  command: more.command ?? null,
  link: more.link ?? null,
});

const SIGN_IN: Record<Provider, (name: string) => AgentHint> = {
  claude: (name) =>
    said(`Run claude on ${name} and sign in, then check again.`, {
      command: 'claude',
    }),
  codex: (name) =>
    said(`Run codex login on ${name}, then check again.`, {
      command: 'codex login',
    }),
  opencode: () =>
    said('Add an OpenRouter key under Keys, and OpenCode uses it.'),
  antigravity: (name) =>
    said(`Open Antigravity on ${name} and sign in, then check again.`, {
      link: { url: 'https://antigravity.google', label: 'Antigravity' },
    }),
};

const INSTALL: Record<Provider, (name: string) => AgentHint> = {
  claude: (name) =>
    said(`To use it, install Claude Code on ${name}.`, {
      link: { url: 'https://claude.com/claude-code', label: 'Claude Code' },
    }),
  codex: (name) =>
    said(`To use it, install it on ${name}:`, {
      command: 'npm install -g @openai/codex',
    }),
  opencode: (name) =>
    said(`To use it, install OpenCode on ${name}.`, {
      link: { url: 'https://opencode.ai', label: 'OpenCode' },
    }),
  antigravity: (name) =>
    said(`To use it, install Antigravity and its agy command on ${name}.`, {
      link: { url: 'https://antigravity.google', label: 'Antigravity' },
    }),
};

const hintOf = (
  provider: Provider,
  standing: AgentStanding,
  name: string,
): AgentHint | null => {
  switch (standing) {
    case 'signedOut':
      return SIGN_IN[provider](name);
    case 'missing':
      return INSTALL[provider](name);
    case 'ready':
    case 'unsure':
      return null;
  }
};

const CHECKED: Record<KeyChecked, string> = {
  unchecked: 'Not checked yet',
  good: 'Works',
  bad: 'Refused by its service',
};

export const providerTitleOf = (provider: Provider) => TITLES[provider];

export const modelKeyOf = ({ provider, model }: ModelChoice) =>
  `${provider}/${model}`;

export const isSignedIn = ({ found }: ProviderState) =>
  found._tag === 'Installed' && found.signedIn === true;

export const foundOffOf = (
  providers: ReadonlyArray<ProviderState>,
): ReadonlyArray<Provider> =>
  providers
    .filter((state) => !state.on && isSignedIn(state))
    .map(({ provider }) => provider);

export type AgentStanding = 'ready' | 'signedOut' | 'unsure' | 'missing';

export interface AgentRow {
  readonly provider: Provider;
  readonly title: string;
  readonly on: boolean;
  readonly standing: AgentStanding;
  readonly caption: string;
  readonly hint: AgentHint | null;
  readonly busy: boolean;
}

export interface EffortOption {
  readonly effort: Effort;
  readonly title: string;
  readonly picked: boolean;
}

export interface ModelRow {
  readonly key: string;
  readonly choice: ModelChoice;
  readonly title: string;
  readonly caption: string;
  readonly efforts: ReadonlyArray<EffortOption>;
}

export interface ModelOption {
  readonly key: string;
  readonly choice: ModelChoice;
  readonly title: string;
  readonly provider: string;
}

export interface KeyRow {
  readonly name: string;
  readonly title: string;
  readonly last4: string;
  readonly checked: KeyChecked;
  readonly caption: string;
  readonly busy: boolean;
}

export interface AppRow {
  readonly plugin: string;
  readonly title: string;
  readonly caption: string;
}

export type ComputerPage =
  | { readonly _tag: 'Gone' }
  | { readonly _tag: 'Offline'; readonly name: string }
  | { readonly _tag: 'TooOld'; readonly name: string }
  | {
      readonly _tag: 'Unreachable';
      readonly name: string;
      readonly why: string;
    }
  | {
      readonly _tag: 'Ready';
      readonly name: string;
      readonly agents: ReadonlyArray<AgentRow> | null;
      readonly found: ReadonlyArray<string>;
      readonly models: ReadonlyArray<ModelRow> | null;
      readonly options: ReadonlyArray<ModelOption>;
      readonly keys: ReadonlyArray<KeyRow> | null;
      readonly modelsBusy: boolean;
      readonly failed: Slip | null;
      readonly checking: boolean;
      readonly away: string | null;
    };

const standingOf = ({ found }: ProviderState): AgentStanding => {
  if (found._tag === 'Missing') return 'missing';
  if (found.signedIn === true) return 'ready';
  return found.signedIn === 'unknown' ? 'unsure' : 'signedOut';
};

const agentCaption = (state: ProviderState, name: string): string => {
  const { found } = state;
  if (found._tag === 'Missing') return `Not installed on ${name}`;
  if (found.signedIn === false) return 'Not signed in';
  const who =
    found.account === null ? 'Signed in' : `Signed in as ${found.account}`;
  if (found.signedIn === 'unknown') return 'Installed';
  const models = found.models.length;
  return `${who} · ${models} ${models === 1 ? 'model' : 'models'}`;
};

const modelInfoOf = (
  providers: ReadonlyArray<ProviderState>,
  choice: ModelChoice,
) => {
  const state = providers.find(({ provider }) => provider === choice.provider);
  return state?.found._tag === 'Installed'
    ? state.found.models.find(({ id }) => id === choice.model)
    : undefined;
};

const EFFORT: Record<Effort, string> = {
  low: 'Low effort',
  medium: 'Medium effort',
  high: 'High effort',
  xhigh: 'Extra high effort',
  max: 'Most effort',
};

const EFFORT_TITLE: Record<Effort, string> = {
  low: 'Low',
  medium: 'Medium',
  high: 'High',
  xhigh: 'Extra high',
  max: 'Most',
};

const isOnFor = (providers: ReadonlyArray<ProviderState>, provider: Provider) =>
  providers.some((state) => state.provider === provider && state.on);

const shownModelsOf = (
  providers: ReadonlyArray<ProviderState>,
  models: ReadonlyArray<ModelChoice>,
): ReadonlyArray<ModelChoice> =>
  models.filter((choice) => isOnFor(providers, choice.provider));

const defaultEffort = (efforts: ReadonlyArray<Effort>): Effort | undefined =>
  efforts.includes('medium') ? 'medium' : efforts[0];

const effortsOf = (
  choice: ModelChoice,
  efforts: ReadonlyArray<Effort>,
): ReadonlyArray<EffortOption> => {
  if (efforts.length < 2) return [];
  const picked = choice.effort ?? defaultEffort(efforts);
  return efforts.map((effort) => ({
    effort,
    title: EFFORT_TITLE[effort],
    picked: effort === picked,
  }));
};

const modelRowOf = (
  choice: ModelChoice,
  info: ModelInfo | undefined,
): ModelRow => ({
  key: modelKeyOf(choice),
  choice,
  title: info?.name ?? choice.model,
  caption: [
    TITLES[choice.provider],
    ...(choice.effort === undefined ? [] : [EFFORT[choice.effort]]),
  ].join(' · '),
  efforts: effortsOf(choice, info?.efforts ?? []),
});

const optionsOf = (
  providers: ReadonlyArray<ProviderState>,
  models: ReadonlyArray<ModelChoice>,
): ReadonlyArray<ModelOption> =>
  providers
    .filter((state) => state.on && isSignedIn(state))
    .flatMap((state) =>
      state.found._tag === 'Installed'
        ? state.found.models.map((info) => {
            const effort = defaultEffort(info.efforts);
            const choice: ModelChoice =
              effort === undefined
                ? { provider: state.provider, model: info.id }
                : { provider: state.provider, model: info.id, effort };
            return {
              key: modelKeyOf(choice),
              choice,
              title: info.name,
              provider: TITLES[state.provider],
            };
          })
        : [],
    )
    .filter(({ choice }) => !models.some((each) => sameModel(each, choice)));

const keyRowOf = (key: KeyInfo, busy: ReadonlySet<string>): KeyRow => ({
  name: key.name,
  title: keyTitleOf(key.name),
  last4: key.last4,
  checked: key.checked,
  caption: `•••• ${key.last4} · ${CHECKED[key.checked]}`,
  busy: busy.has(`key/${key.name}`),
});

const agentRowOf = (
  state: ProviderState,
  name: string,
  busy: ReadonlySet<string>,
): AgentRow => {
  const standing = standingOf(state);
  return {
    provider: state.provider,
    title: TITLES[state.provider],
    on: state.on,
    standing,
    caption: agentCaption(state, name),
    hint: hintOf(state.provider, standing, name),
    busy: busy.has(`agent/${state.provider}`),
  };
};

export const pageOf = ({ model, props, data }: Self): ComputerPage => {
  const { computer } = props;
  if (computer === null) return { _tag: 'Gone' };
  const { name } = computer;
  const results: ReadonlyArray<Asked<unknown>> = [
    data.providers.value,
    data.models.value,
    data.keys.value,
  ];
  const providers = valueOf(data.providers.value);
  const models = valueOf(data.models.value);
  const keys = valueOf(data.keys.value);
  if (!computer.online && providers === null) return { _tag: 'Offline', name };
  const unreached = results.flatMap((result) => unreachedOf(result) ?? []);
  if (unreached.some(({ tooOld }) => tooOld)) return { _tag: 'TooOld', name };
  const lost = results.find(
    (result) => result._tag === 'Failure' && result.value === null,
  );
  if (lost !== undefined)
    return {
      _tag: 'Unreachable',
      name,
      why: unreachedOf(lost)?.why ?? '',
    };
  const busy = new Set(model.busy);
  const said = 'This is what it said last.';
  return {
    _tag: 'Ready',
    name,
    agents:
      providers === null
        ? null
        : providers.map((state) => agentRowOf(state, name, busy)),
    found:
      model.found && providers !== null
        ? foundOffOf(providers).map((each) => TITLES[each])
        : [],
    models:
      providers === null || models === null
        ? null
        : shownModelsOf(providers, models).map((choice) =>
            modelRowOf(choice, modelInfoOf(providers, choice)),
          ),
    options:
      providers === null || models === null ? [] : optionsOf(providers, models),
    keys: keys === null ? null : keys.map((key) => keyRowOf(key, busy)),
    modelsBusy: busy.has('models'),
    failed: model.failed,
    checking: results.some(isFetching),
    away: !computer.online
      ? `${name} is offline. ${said}`
      : unreached.length > 0
        ? `Couldn’t reach ${name}. ${said}`
        : null,
  };
};

export const appsOf = ({ props }: Self): ReadonlyArray<AppRow> =>
  (props.computer?.plugins ?? []).map((plugin) => ({
    plugin: plugin.plugin,
    title: plugin.title ?? plugin.plugin,
    caption: !plugin.on
      ? 'Off'
      : plugin.running
        ? 'Running'
        : 'On, not running',
  }));

export const withModel = (
  models: ReadonlyArray<ModelChoice>,
  added: ModelChoice,
): ReadonlyArray<ModelChoice> =>
  models.some((each) => sameModel(each, added)) ? models : [...models, added];

export const withEffort = (
  models: ReadonlyArray<ModelChoice>,
  changed: ModelChoice,
  effort: Effort,
): ReadonlyArray<ModelChoice> =>
  models.map((each) => (sameModel(each, changed) ? { ...each, effort } : each));

export const withoutModel = (
  models: ReadonlyArray<ModelChoice>,
  removed: ModelChoice,
): ReadonlyArray<ModelChoice> =>
  models.filter((each) => !sameModel(each, removed));

export const sortedModels = (
  models: ReadonlyArray<ModelChoice>,
  order: ReadonlyArray<ModelChoice>,
): ReadonlyArray<ModelChoice> => [
  ...order,
  ...models.filter((each) => !order.some((sorted) => sameModel(sorted, each))),
];

export const withTurned = (
  providers: ReadonlyArray<ProviderState>,
  turns: ReadonlyArray<{ readonly provider: Provider; readonly on: boolean }>,
): ReadonlyArray<ProviderState> =>
  providers.map((state) => {
    const turn = turns.find(({ provider }) => provider === state.provider);
    return turn === undefined ? state : { ...state, on: turn.on };
  });
