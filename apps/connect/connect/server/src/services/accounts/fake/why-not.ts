import { CLAUDE } from '@kestack/ai-toolkit/accounts';
import type { Account } from '@kestack/ai-toolkit/accounts';
import type { StartInput } from '@kestack/ai-toolkit/agent';
import { modelsFor } from './offered.ts';
import type { State } from './state.ts';

export const BROKEN = 'It did not start';

export const whyNotReady = (
  { accounts, claudeCode }: State,
  { provider, home }: Account,
) => {
  const signedIn = accounts[home];
  if (provider === CLAUDE && claudeCode === 'Missing')
    return 'Claude Code is not installed';
  if (signedIn === undefined) return 'This account is not signed in.';
  return signedIn.isBroken ? BROKEN : null;
};

export const whyNoModel = (
  { accounts }: State,
  { provider, home }: Account,
  { model }: Pick<StartInput, 'model'>,
) =>
  model?.id === undefined ||
  modelsFor(provider).some(
    ({ id }) =>
      id === model.id && !(accounts[home]?.takenAway.includes(id) ?? false),
  )
    ? null
    : `There is no model ${model.id}.`;
