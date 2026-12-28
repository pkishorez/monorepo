import { Actor } from '@kestack/kabuki';
import { View } from '@kestack/kabuki/react';
import {
  AccountSwitcherLive,
  AccountSwitcherView,
  CurrentAccount,
} from '@kestack/web-platform/ui/blocks/account-switcher';
import { AboutTodos } from '../replica/index.ts';
import { Todos, TodosView } from './children/actor-todos/index.ts';
import { forgetTheRest, watchAccounts } from './effects.ts';
import { WebsiteShape } from './shape.ts';
import { Body } from './view/index.ts';

export const Website = WebsiteShape.build({
  init: () => ({ model: { signedIn: null }, state: { _tag: 'Checking' } }),
  provides: {
    capabilities: CurrentAccount.capabilities,
    layer: () => CurrentAccount.layer,
  },
  data: { about: AboutTodos.read(() => ({})) },
  workers: {
    accounts: { run: watchAccounts },
    forgetTheRest: {
      each: ({ model: { signedIn } }) =>
        signedIn === null ? [] : [signedIn.join(' ')],
      run: forgetTheRest,
    },
  },
  on: {
    AccountsSeen: ({ active, signedIn }) => ({
      model: { signedIn },
      state:
        active === null
          ? { _tag: 'SignedOut' }
          : { _tag: 'SignedIn', account: active },
    }),
  },
  children: {
    accountSwitcher: Actor.child(AccountSwitcherLive, {
      input: () => ({ maxAccounts: 5 }),
    }),
  },
  states: {
    SignedIn: {
      children: {
        todos: Actor.child(Todos, {
          each: ({ state }) => [state.account],
          key: (account) => account,
          input: ({ row }) => ({ account: row }),
        }),
      },
    },
  },
});

export const WebsiteView = View.make(Website, (self) => (
  <Body
    {...self}
    accountSwitcher={
      <AccountSwitcherView instance={self.children.accountSwitcher} />
    }
    todos={
      self._tag === 'SignedIn'
        ? self.children.todos.map((one) => (
            <TodosView key={one.key} instance={one} />
          ))
        : null
    }
  />
));
