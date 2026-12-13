import type { InstanceOf } from '@kestack/kabuki/types';
import {
  type Effort,
  type KeyChecked,
  type ModelChoice,
  type Provider,
  type ProviderState,
  sameModel,
} from '@kestack/connect-protocol/agent';
import { keyTitleOf } from '../../../../../../../../logic/shared/index.ts';
import type { ComputerPageShape, Setup, Slip } from './shape.ts';

type Self = Pick<InstanceOf<typeof ComputerPageShape>, 'model' | 'props'>;

const TITLES: Record<Provider, string> = {
  claude: 'Claude Code',
  codex: 'Codex',
  opencode: 'OpenCode',
  antigravity: 'Antigravity',
};

const SIGN_IN: Record<Provider, string> = {
  claude: 'claude login',
  codex: 'codex login',
  opencode: 'opencode auth login',
  antigravity: 'antigravity login',
};

const INSTALL: Record<Provider, string> = {
  claude: 'npm install -g @anthropic-ai/claude-code',
  codex: 'npm install -g @openai/codex',
  opencode: 'npm install -g opencode-ai',
  antigravity: 'npm install -g @google/antigravity',
};

const CHECKED: Record<KeyChecked, string> = {
  unchecked: 'Not checked yet',
  good: 'Works',
  bad: 'Refused by its service',
};

export const providerTitleOf = (provider: Provider) => TITLES[provider];

export const modelKeyOf = ({ provider, model }: ModelChoice) =>
  `${provider}/${model}`;

export const isLoadingOnline = ({ model, props }: Self) =>
  model.reading._tag === 'Loading' && props.computer?.online === true;

export const isSignedIn = ({ found }: ProviderState) =>
  found._tag === 'Installed' && found.signedIn === true;

export const foundOffOf = (setup: Setup): ReadonlyArray<Provider> =>
  setup.providers
    .filter((state) => !state.on && isSignedIn(state))
    .map(({ provider }) => provider);

export type AgentStanding = 'ready' | 'signedOut' | 'unsure' | 'missing';

export interface AgentRow {
  readonly provider: Provider;
  readonly title: string;
  readonly on: boolean;
  readonly standing: AgentStanding;
  readonly caption: string;
  readonly signIn: string;
  readonly install: string;
  readonly busy: boolean;
}

export interface ModelRow {
  readonly key: string;
  readonly choice: ModelChoice;
  readonly title: string;
  readonly caption: string;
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
  | { readonly _tag: 'Loading'; readonly name: string }
  | { readonly _tag: 'TooOld'; readonly name: string }
  | {
      readonly _tag: 'Unreachable';
      readonly name: string;
      readonly why: string;
    }
  | {
      readonly _tag: 'Ready';
      readonly name: string;
      readonly agents: ReadonlyArray<AgentRow>;
      readonly found: ReadonlyArray<string>;
      readonly models: ReadonlyArray<ModelRow>;
      readonly options: ReadonlyArray<ModelOption>;
      readonly keys: ReadonlyArray<KeyRow>;
      readonly modelsBusy: boolean;
      readonly failed: Slip | null;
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

const modelInfoOf = (setup: Setup, choice: ModelChoice) => {
  const state = setup.providers.find(
    ({ provider }) => provider === choice.provider,
  );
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

export const isOnFor = (setup: Setup, provider: Provider) =>
  setup.providers.some((state) => state.provider === provider && state.on);

export const shownModelsOf = (setup: Setup): ReadonlyArray<ModelChoice> =>
  setup.models.filter((choice) => isOnFor(setup, choice.provider));

const defaultEffort = (efforts: ReadonlyArray<Effort>): Effort | undefined =>
  efforts.includes('medium') ? 'medium' : efforts[0];

const optionsOf = (setup: Setup): ReadonlyArray<ModelOption> =>
  setup.providers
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
    .filter(
      ({ choice }) => !setup.models.some((each) => sameModel(each, choice)),
    );

export const pageOf = ({ model, props }: Self): ComputerPage => {
  const { computer } = props;
  if (computer === null) return { _tag: 'Gone' };
  const { name } = computer;
  const { reading } = model;
  if (reading._tag === 'Ready') {
    const busy = new Set(model.busy);
    return {
      _tag: 'Ready',
      name,
      agents: reading.providers.map((state) => ({
        provider: state.provider,
        title: TITLES[state.provider],
        on: state.on,
        standing: standingOf(state),
        caption: agentCaption(state, name),
        signIn: SIGN_IN[state.provider],
        install: INSTALL[state.provider],
        busy: busy.has(`agent/${state.provider}`),
      })),
      found: model.found ? foundOffOf(reading).map((each) => TITLES[each]) : [],
      models: shownModelsOf(reading).map((choice) => ({
        key: modelKeyOf(choice),
        choice,
        title: modelInfoOf(reading, choice)?.name ?? choice.model,
        caption: [
          TITLES[choice.provider],
          ...(choice.effort === undefined ? [] : [EFFORT[choice.effort]]),
        ].join(' · '),
      })),
      options: optionsOf(reading),
      keys: reading.keys.map((key) => ({
        name: key.name,
        title: keyTitleOf(key.name),
        last4: key.last4,
        checked: key.checked,
        caption: `•••• ${key.last4} · ${CHECKED[key.checked]}`,
        busy: busy.has(`key/${key.name}`),
      })),
      modelsBusy: busy.has('models'),
      failed: model.failed,
    };
  }
  if (!computer.online) return { _tag: 'Offline', name };
  switch (reading._tag) {
    case 'Loading':
      return { _tag: 'Loading', name };
    case 'TooOld':
      return { _tag: 'TooOld', name };
    case 'Unreachable':
      return { _tag: 'Unreachable', name, why: reading.why };
  }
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

export const withoutModel = (
  models: ReadonlyArray<ModelChoice>,
  removed: ModelChoice,
): ReadonlyArray<ModelChoice> =>
  models.filter((each) => !sameModel(each, removed));

export const sortedModels = (
  setup: Setup,
  order: ReadonlyArray<ModelChoice>,
): ReadonlyArray<ModelChoice> => [
  ...order,
  ...setup.models.filter(
    (each) => !order.some((sorted) => sameModel(sorted, each)),
  ),
];

export const withTurned = (
  setup: Setup,
  turns: ReadonlyArray<{ readonly provider: Provider; readonly on: boolean }>,
): Setup => ({
  ...setup,
  providers: setup.providers.map((state) => {
    const turn = turns.find(({ provider }) => provider === state.provider);
    return turn === undefined ? state : { ...state, on: turn.on };
  }),
});
