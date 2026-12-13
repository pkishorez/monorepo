import type { InstanceOf } from '@kestack/kabuki/types';
import type { ChatsShape } from './shape.js';

type Data = InstanceOf<typeof ChatsShape>;
type Model = Data['model'];

export const liveKeyOf = (plugin: string, chat: string) => `${plugin}/${chat}`;

export const chatKeys = (model: Pick<Model, 'live'>) =>
  Object.entries(model.live).map(([key, { round }]) => `${key}#${round}`);

export const liveOfChild = (key: string) => key.slice(0, key.lastIndexOf('#'));

export const chatInputOf = (model: Model, key: string) => {
  const live = model.live[liveOfChild(key)]!;
  return {
    plugin: live.plugin,
    chat: live.chat,
    computerId: model.computerId,
  };
};

export const localOf = (props: Data['props'], key: string) =>
  props.locals[liveOfChild(key).split('/')[0]!] ?? null;
