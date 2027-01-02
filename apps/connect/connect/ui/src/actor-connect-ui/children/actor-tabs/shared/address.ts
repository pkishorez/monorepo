import { Route, Router } from '@kestack/kabuki/routing';
import { placeAbove, withAgents, within } from './place.ts';
import type { Place } from './place.ts';

const BETWEEN_AGENTS = '~';

const routes = Router.define({
  Computers: Route.at('/'),
  Settings: Route.at('/settings'),
  Computer: Route.at('/computers/:computerId', {
    children: {
      Agent: Route.at('/agents/:agent', {
        children: { Models: Route.at('/models') },
      }),
      Models: Route.at('/models'),
      AppSettings: Route.at('/apps/:app'),
    },
  }),
  Assistant: Route.at('/assistant', {
    children: {
      On: Route.at('/:computerId', {
        children: {
          Archived: Route.at('/archived', {
            children: {
              Chat: Route.at('/:chatId', {
                children: { Agents: Route.at('/agents/:agents') },
              }),
            },
          }),
          Chats: Route.at('/chats', {
            children: {
              Model: Route.at('/uses', {
                children: { Apps: Route.at('/apps') },
              }),
              Chat: Route.at('/:chatId', {
                children: {
                  Model: Route.at('/uses', {
                    children: { Apps: Route.at('/apps') },
                  }),
                  Agents: Route.at('/agents/:agents'),
                },
              }),
            },
          }),
        },
      }),
    },
  }),
  App: Route.at('/apps/:app', {
    children: { Thing: Route.at('/:computerId/:collection/:id') },
  }),
});

const routeTo = (at: Place) => {
  switch (at._tag) {
    case 'Computers':
      return routes.Computers();
    case 'Settings':
      return routes.Settings();
    case 'Computer':
      return routes.Computer({ computerId: at.computerId });
    case 'Agent':
      return routes.Computer.Agent({
        computerId: at.computerId,
        agent: at.agent,
      });
    case 'Models':
      return at.agent === null
        ? routes.Computer.Models({ computerId: at.computerId })
        : routes.Computer.Agent.Models({
            computerId: at.computerId,
            agent: at.agent,
          });
    case 'AppSettings':
      return routes.Computer.AppSettings({
        computerId: at.computerId,
        app: at.app,
      });
    case 'Assistant': {
      const { computerId, chatId, drawer, agents, inArchive } = at;
      if (computerId === null) return routes.Assistant();
      const { On } = routes.Assistant;
      switch (drawer) {
        case null: {
          const isArchived = inArchive === true;
          if (chatId === null)
            return isArchived
              ? On.Archived({ computerId })
              : On({ computerId });
          const { Chat } = isArchived ? On.Archived : On.Chats;
          return agents === undefined
            ? Chat({ computerId, chatId })
            : Chat.Agents({
                computerId,
                chatId,
                agents: agents.join(BETWEEN_AGENTS),
              });
        }
        case 'Model':
          return chatId === null
            ? On.Chats.Model({ computerId })
            : On.Chats.Chat.Model({ computerId, chatId });
        case 'Apps':
          return chatId === null
            ? On.Chats.Model.Apps({ computerId })
            : On.Chats.Chat.Model.Apps({ computerId, chatId });
      }
    }
    case 'OpenApp':
      return at.thing === null
        ? routes.App({ app: at.app })
        : routes.App.Thing({ app: at.app, ...at.thing });
  }
};

export const addressOf = (at: Place) => routes.path(routeTo(at));

export const trailTo = (at: Place): ReadonlyArray<string> =>
  at._tag === 'Computers'
    ? [addressOf(at)]
    : [...trailTo(placeAbove(at)), addressOf(at)];

export const placeAt = (address: string): Place => {
  const read = routes.read(address);
  if (read._tag !== 'Found') return { _tag: 'Computers' };
  const { route } = read;
  switch (route._tag) {
    case 'Computers':
      return { _tag: 'Computers' };
    case 'Settings':
      return { _tag: 'Settings' };
    case 'Computer': {
      const { computerId } = route.params;
      switch (route.child?._tag) {
        case 'Agent':
          return {
            _tag: route.child.child === null ? 'Agent' : 'Models',
            computerId,
            ...route.child.params,
          };
        case 'Models':
          return { _tag: 'Models', computerId, agent: null };
        case 'AppSettings':
          return { _tag: 'AppSettings', computerId, ...route.child.params };
        default:
          return { _tag: 'Computer', computerId };
      }
    }
    case 'Assistant': {
      const listed = route.child?.child ?? null;
      const inChats = listed?.child ?? null;
      const chat = inChats?._tag === 'Chat' ? inChats : null;
      const inChat = chat?.child ?? null;
      const agents = inChat?._tag === 'Agents' ? inChat.params.agents : null;
      const drawer =
        inChats?._tag === 'Model'
          ? inChats
          : inChat?._tag === 'Model'
            ? inChat
            : null;
      return {
        _tag: 'Assistant',
        computerId: route.child?.params.computerId ?? null,
        chatId: chat?.params.chatId ?? null,
        drawer: drawer?.child?._tag ?? drawer?._tag ?? null,
        ...withAgents(agents?.split(BETWEEN_AGENTS) ?? []),
        ...within(listed?._tag === 'Archived'),
      };
    }
    case 'App':
      return {
        _tag: 'OpenApp',
        app: route.params.app,
        thing: route.child?.params ?? null,
      };
  }
};
