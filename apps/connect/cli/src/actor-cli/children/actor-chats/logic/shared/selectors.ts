import type {
  Attention,
  ChatStatus,
} from '@kestack/connect-plugin-contract/shared';
import type { InstanceOf } from '@kestack/kabuki/types';
import type { ChatsShape } from './shape.js';

type Data = InstanceOf<typeof ChatsShape>;
type Model = Data['model'];

export const keyOf = (plugin: string, chat: string) => `${plugin}/${chat}`;

export const chatKeys = (model: Pick<Model, 'chats'>) =>
  Object.keys(model.chats);

export const chatInputOf = (model: Model, key: string) => {
  const { plugin, chat, fresh } = model.chats[key]!;
  return { plugin, chat, fresh, computerId: model.computerId };
};

export const localOf = (props: Data['props'], key: string) =>
  props.locals[key.split('/')[0]!] ?? null;

export const attentionOf = (
  computer: string,
  plugin: string,
  chat: string,
  status: ChatStatus,
  unseen: boolean,
  at: number,
): Attention | null =>
  status === 'waiting'
    ? { plugin, computer, chat, why: 'waiting', at }
    : (status === 'done' || status === 'failed') && unseen
      ? { plugin, computer, chat, why: 'ended', at }
      : null;

export const isAwake = (key: string) => {
  let seen = false;
  return ({ model }: { readonly model: Pick<Model, 'chats'> }) => {
    const held = model.chats[key];
    if (held === undefined) return seen;
    seen = true;
    return held.status !== null;
  };
};
