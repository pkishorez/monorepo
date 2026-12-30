import { Route, Router } from '@kestack/kabuki/routing';
import { AssistantTab, placeAbove } from './place.ts';
import type { Place } from './place.ts';

const routes = Router.define({
  Computers: Route.at('/'),
  Settings: Route.at('/settings'),
  Computer: Route.at('/computers/:computerId', {
    children: {
      Agent: Route.at('/agents/:agent'),
      AppSettings: Route.at('/apps/:app'),
    },
  }),
  Assistant: Route.at('/assistant', {
    children: {
      On: Route.at('/:computerId', {
        children: {
          Tab: Route.at('/:tab', {
            params: { tab: AssistantTab },
            children: { Chat: Route.at('/:chatId') },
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
    case 'AppSettings':
      return routes.Computer.AppSettings({
        computerId: at.computerId,
        app: at.app,
      });
    case 'Assistant': {
      const { computerId, tab, chatId } = at;
      if (computerId === null) return routes.Assistant();
      if (chatId !== null)
        return routes.Assistant.On.Tab.Chat({ computerId, tab, chatId });
      return tab === 'chats'
        ? routes.Assistant.On({ computerId })
        : routes.Assistant.On.Tab({ computerId, tab });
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
          return { _tag: 'Agent', computerId, ...route.child.params };
        case 'AppSettings':
          return { _tag: 'AppSettings', computerId, ...route.child.params };
        default:
          return { _tag: 'Computer', computerId };
      }
    }
    case 'Assistant': {
      const tab = route.child?.child;
      return {
        _tag: 'Assistant',
        computerId: route.child?.params.computerId ?? null,
        tab: tab?.params.tab ?? 'chats',
        chatId: tab?.child?.params.chatId ?? null,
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
