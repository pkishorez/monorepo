import { Schema } from 'effect';

export const Tab = Schema.Literals(['play', 'fakes', 'actors', 'console']);

export type Tab = typeof Tab.Type;

export const Wide = Schema.Literals(['page', 'trail']);

export type Wide = typeof Wide.Type;

export interface Present {
  readonly fakes: boolean;
  readonly heard: ReadonlyArray<boolean>;
}

export const presentTabs = ({ fakes, heard }: Present): ReadonlyArray<Tab> =>
  heard.every(Boolean)
    ? [...(fakes ? (['play', 'fakes'] as const) : []), 'actors', 'console']
    : [];

export const shownTab = (tab: Tab, tabs: ReadonlyArray<Tab>): Tab | null =>
  tabs.includes(tab) ? tab : (tabs[0] ?? null);
