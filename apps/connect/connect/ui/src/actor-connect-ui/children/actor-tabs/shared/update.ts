import { Schema } from 'effect';
import { AppUpdate } from '@kestack/connect-contracts/connect-ui/for-app-ui';
import type { Release } from '../../../../replica/index.ts';
import { updateSeen } from '../../../shared/index.ts';
import type { Known } from '../../../shared/index.ts';
import { yourApps } from './known.ts';

export const WaitingUpdate = Schema.Struct({
  changed: Schema.Array(Schema.String),
  ...AppUpdate.fields,
});

interface Tabs extends Known {
  readonly model: { readonly notUpdated: string | null };
  readonly state:
    | { readonly _tag: 'Still' }
    | { readonly _tag: 'Updating'; readonly update: Release['update'] };
}

const names = new Intl.ListFormat('en');

export const waitingUpdate = (tabs: Tabs): WaitingUpdate | null => {
  const { state, model } = tabs;
  const isUpdating = state._tag === 'Updating';
  const update = isUpdating ? state.update : updateSeen(tabs);
  return update === null
    ? null
    : { ...update, isUpdating, problem: model.notUpdated };
};

export const appUpdate = (
  update: WaitingUpdate | null,
  { name }: { readonly name: string },
): AppUpdate | null => {
  if (update === null || !update.changed.includes(name)) return null;
  const { restarts, isUpdating, problem } = update;
  return { restarts, isUpdating, problem };
};

export const isConnectNew = (known: Known, update: WaitingUpdate | null) => {
  const tabs = yourApps(known).map(({ name }) => name);
  return update !== null && update.changed.some((name) => !tabs.includes(name));
};

export const restartsLine = ({ restarts }: AppUpdate) =>
  restarts.length === 0
    ? 'Nothing restarts.'
    : `${names.format(restarts)} will restart.`;

export const updateLine = (update: WaitingUpdate) =>
  `New: ${names.format(update.changed)}. ${restartsLine(update)}`;

export type WaitingUpdate = typeof WaitingUpdate.Type;
