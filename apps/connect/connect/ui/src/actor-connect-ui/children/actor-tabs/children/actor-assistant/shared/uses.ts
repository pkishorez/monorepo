import { firstSettings } from '@kestack/connect-contracts/connect-server/for-connect-ui';
import type { InstanceOf } from '@kestack/kabuki/types';
import type {
  AgentSeen,
  ChatSettings,
} from '../../../../../../replica/index.ts';
import {
  effortsOf,
  isModelGone,
  modelName,
  speedsOf,
} from '../../../shared/index.ts';
import type { YourApp } from '../../../shared/index.ts';
import type { AssistantShape } from '../shape.ts';
import { agentForNew } from './selectors.ts';

type Self = InstanceOf<typeof AssistantShape>;

export const settingsForNew = (self: Pick<Self, 'data' | 'model'>) => {
  const agent = agentForNew(self);
  if (agent === null) return null;
  const { settings } = self.model;
  return settings?._tag === agent.kind ? settings : firstSettings(agent);
};

export const withModel = (
  agent: AgentSeen,
  settings: ChatSettings,
  model: string | null,
): ChatSettings => {
  const { effort } = settings;
  const next = {
    model,
    effort:
      effort !== null && effortsOf(agent, model).includes(effort)
        ? effort
        : null,
  };
  if (settings._tag === 'Antigravity') return { ...settings, ...next };
  const { speed } = settings;
  return {
    ...settings,
    ...next,
    speed: speedsOf(agent, model).some(({ id }) => id === speed) ? speed : null,
  };
};

export const goneModel = (
  agent: AgentSeen | null,
  settings: ChatSettings | null,
) =>
  agent !== null && settings !== null && isModelGone(agent, settings.model)
    ? `${agent.name} doesn’t offer ${settings.model} any more.`
    : null;

export const usesLine = (
  agent: AgentSeen | null,
  settings: ChatSettings | null,
  apps: ReadonlyArray<Pick<YourApp, 'id' | 'name'>>,
  without: ReadonlyArray<string>,
) => {
  const used = apps.filter(({ id }) => !without.includes(id));
  const names =
    used.length > 2
      ? `${used.length} Apps`
      : used.map(({ name }) => name).join(', ');
  return [
    agent?.name ?? 'No agent',
    ...(agent === null || settings === null || settings.model === null
      ? []
      : [modelName(agent, settings.model)]),
    ...(apps.length === 0 ? [] : [names === '' ? 'no Apps' : names]),
  ].join(' · ');
};
