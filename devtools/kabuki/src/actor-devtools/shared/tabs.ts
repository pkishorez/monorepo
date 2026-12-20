import type { Tab } from '../shape.ts';

export interface Present {
  readonly scenes: boolean;
  readonly fakes: boolean;
  readonly inline: boolean;
}

export const tabsOf = ({
  scenes,
  fakes,
  inline,
}: Present): ReadonlyArray<Tab> => [
  ...(scenes ? (['scenes'] as const) : []),
  ...(fakes ? (['world'] as const) : []),
  'inside',
  ...(inline ? [] : (['remote'] as const)),
];

export const shownOf = (tab: Tab, tabs: ReadonlyArray<Tab>): Tab =>
  tabs.includes(tab) ? tab : tabs[0]!;
