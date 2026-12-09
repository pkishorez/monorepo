import { Effect, Layer } from 'effect';
import { Tabs } from '../contract/index.ts';

const keyOf = (account: string) => `connect:tab:${account}`;

export const tabsLayer = Layer.succeed(
  Tabs,
  Tabs.of({
    last: (account) =>
      Effect.try(() => localStorage.getItem(keyOf(account))).pipe(
        Effect.orElseSucceed(() => null),
      ),
    keep: (account, tab) =>
      Effect.try(() => localStorage.setItem(keyOf(account), tab)).pipe(
        Effect.ignore,
      ),
  }),
);
