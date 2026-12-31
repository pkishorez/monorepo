import type { StartInput } from '@kestack/ai-toolkit/agent';
import type { AgentKind } from '@kestack/connect-contracts/connect-server/for-connect-ui';
import type { State } from './state.ts';

const PROGRAMS: Readonly<Record<AgentKind, string>> = {
  Claude: 'Claude Code',
  Codex: 'Codex',
  Antigravity: 'Antigravity',
};

export const whyNotReady = ({ homes }: State, home: string) => {
  const { kind = 'Claude', status } = homes[home] ?? {};
  switch (status?._tag) {
    case 'Ready':
      return null;
    case 'Failed':
      return status.why;
    case 'NotInstalled':
      return `${PROGRAMS[kind]} is not installed`;
    default:
      return `${kind} is not signed in. Sign in with it in a terminal.`;
  }
};

export const whyNoModel = (
  { homes }: State,
  home: string,
  { model }: Pick<StartInput, 'model'>,
) => {
  const status = homes[home]?.status;
  return status?._tag !== 'Ready' ||
    model?.id === undefined ||
    status.models.some(({ id }) => id === model.id)
    ? null
    : `There is no model ${model.id}.`;
};
