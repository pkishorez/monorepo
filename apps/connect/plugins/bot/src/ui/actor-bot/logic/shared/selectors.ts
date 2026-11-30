import type { InstanceOf } from '@kestack/kabuki/types';
import type { Chat, Mcp, McpPick } from '@kestack/connect-plugin-bot/api';
import type { BotShape } from './shape.ts';

type Data = InstanceOf<typeof BotShape>;

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

export const reachableIds = ({ model }: Data) =>
  model.computers.filter((each) => each.reachable).map((each) => each.id);

export const listsChats = (data: Data) => reachableIds(data).length > 0;

export const chatsPropsOf = (data: Data) => ({
  computers: reachableIds(data),
});

export const offlineOf = ({ model }: Data) =>
  model.computers.filter((each) => !each.reachable);

export const nameOf = ({ model }: Data, id: string) =>
  model.computers.find((each) => each.id === id)?.name ?? 'a Computer';

export const keyOf = (chat: {
  readonly computer: string;
  readonly id: string;
}) => `${chat.computer}/${chat.id}`;

export const chatKeyOf = ({ state }: InstanceOf<typeof BotShape, 'Chatting'>) =>
  keyOf({ computer: state.computer, id: state.session });

export const leftChatOf = <
  C extends { readonly computer: string; readonly id: string },
>(
  { model }: Data,
  chats: ReadonlyArray<C>,
) => chats.find((chat) => keyOf(chat) === model.left) ?? null;

export const openedOf = ({ state }: Data) =>
  state._tag === 'Chatting'
    ? keyOf({ computer: state.computer, id: state.session })
    : null;

export const waitsOnChats = (data: Data, listing: boolean | undefined) =>
  !data.model.heard || (listing ?? listsChats(data));

export const chatTitleOf = (chat: Chat) =>
  chat.title.trim() === '' ? 'New chat' : chat.title;

export const ago = (at: number, now: number) => {
  const gone = Math.max(0, now - at);
  if (gone < MINUTE) return 'now';
  if (gone < HOUR) return `${Math.floor(gone / MINUTE)}m`;
  if (gone < DAY) return `${Math.floor(gone / HOUR)}h`;
  if (gone < 7 * DAY) return `${Math.floor(gone / DAY)}d`;
  return new Date(at).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
  });
};

export const byPlugin = (mcps: ReadonlyArray<Mcp>) => {
  const groups = new Map<
    string,
    { plugin: string; about: string; mcps: Mcp[] }
  >();
  for (const mcp of mcps) {
    const group = groups.get(mcp.plugin) ?? {
      plugin: mcp.plugin,
      about: mcp.about,
      mcps: [],
    };
    group.mcps.push(mcp);
    groups.set(mcp.plugin, group);
  }
  return [...groups.values()];
};

export const mcpKey = (mcp: {
  readonly computer: string;
  readonly plugin: string;
  readonly instance: string;
}) => `${mcp.computer}/${mcp.plugin}/${mcp.instance}`;

export const mcpPlaceOf = (mcp: Mcp) =>
  mcp.instance === 'default'
    ? mcp.computerName
    : `${mcp.computerName} · ${mcp.instance}`;

export const picksFrom = (
  mcps: ReadonlyArray<Mcp>,
  keys: ReadonlyArray<string>,
) =>
  mcps
    .filter((mcp) => mcp.available && keys.includes(mcpKey(mcp)))
    .map(({ computer, plugin, instance }) => ({ computer, plugin, instance }));

export const isPicked = (picked: ReadonlyArray<McpPick>, mcp: McpPick) =>
  picked.some(
    (each) =>
      each.computer === mcp.computer &&
      each.plugin === mcp.plugin &&
      each.instance === mcp.instance,
  );
