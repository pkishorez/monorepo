import { Schema } from 'effect';

export const Tab = Schema.Literals(['actors', 'scenes', 'world', 'console']);

export type Tab = typeof Tab.Type;

export const Wide = Schema.Literals(['page', 'panel']);

export type Wide = typeof Wide.Type;

export interface Present {
  readonly scenes: boolean;
  readonly fakes: boolean;
  readonly heard: ReadonlyArray<boolean>;
}

export const presentTabs = ({
  scenes,
  fakes,
  heard,
}: Present): ReadonlyArray<Tab> =>
  heard.every(Boolean)
    ? [
        'actors',
        ...(scenes ? (['scenes'] as const) : []),
        ...(fakes ? (['world'] as const) : []),
        'console',
      ]
    : [];

export const shownTab = (tab: Tab, tabs: ReadonlyArray<Tab>): Tab | null =>
  tabs.includes(tab) ? tab : (tabs[0] ?? null);
