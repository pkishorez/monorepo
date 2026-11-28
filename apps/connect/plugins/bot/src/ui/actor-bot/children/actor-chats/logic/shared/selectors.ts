import { BotReplica } from '../../../../logic/shared/index.ts';
import type { ChatsData } from './shape.ts';

export const chatsOf = ({ model }: ChatsData) =>
  model.rows
    .map(({ row }) => row)
    .toSorted((a, b) => b.createdAt - a.createdAt);

export const chatsProblem = ({ model }: ChatsData) =>
  model.status === 'failed' ? model.problem : null;

export const isListing = ({ model, props }: ChatsData) => {
  if (model.status === 'loading') return true;
  const unknown = new Set(model.neverSynced);
  return (
    model.rows.length === 0 &&
    props.computers.some((id) => unknown.has(BotReplica.instanceName(id)))
  );
};
