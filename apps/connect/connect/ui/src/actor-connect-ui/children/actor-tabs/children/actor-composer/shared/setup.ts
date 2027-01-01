import type {
  AgentSeen,
  ChatSettings,
} from '../../../../../../replica/index.ts';
import { isModelGone } from '../../../shared/index.ts';

export const goneModel = (
  agent: AgentSeen | null,
  settings: ChatSettings | null,
) =>
  agent !== null && settings !== null && isModelGone(agent, settings.model)
    ? `${agent.name} doesn’t offer ${settings.model} any more.`
    : null;
