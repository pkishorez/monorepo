import type {
  AgentSeen,
  ChatSettings,
} from '../../../../../../replica/index.ts';
import { effortsOf, isModelGone, speedsOf } from '../../../shared/index.ts';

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
