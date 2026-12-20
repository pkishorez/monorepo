import type { Tab } from '../shape.ts';

export interface Present {
  readonly scenes: boolean;
  readonly fakes: boolean;
  readonly inline: boolean;
  readonly heard: ReadonlyArray<boolean>;
}

export const tabsOf = ({
  scenes,
  fakes,
  inline,
  heard,
}: Present): ReadonlyArray<Tab> =>
  heard.every(Boolean)
    ? [
        ...(scenes ? (['scenes'] as const) : []),
        ...(fakes ? (['world'] as const) : []),
        'inside',
        ...(inline ? [] : (['remote'] as const)),
      ]
    : [];

export const shownOf = (tab: Tab, tabs: ReadonlyArray<Tab>): Tab | null =>
  tabs.includes(tab) ? tab : (tabs[0] ?? null);
