import { appsSeen, hasComputers } from '../../../shared/index.ts';
import type { Known } from '../../../shared/index.ts';
import { yourApps } from './known.ts';
import type { Place } from './place.ts';

type Opened = Known & {
  readonly model: { readonly opened: ReadonlyArray<string> };
};

export const openedApps = (tabs: Opened) => {
  const apps = yourApps(tabs);
  return tabs.model.opened.flatMap((id) => apps.filter((app) => app.id === id));
};

export const goneApps = (tabs: Opened) => {
  if (appsSeen(tabs) === null || !hasComputers(tabs)) return [];
  const apps = yourApps(tabs);
  return tabs.model.opened.filter((id) => !apps.some((app) => app.id === id));
};

export const shownApp = ({ at }: { readonly at: Place }) =>
  at._tag === 'OpenApp' ? at.app : null;

export const shownThing = (
  { at }: { readonly at: Place },
  { id }: { readonly id: string },
) => (at._tag === 'OpenApp' && at.app === id ? at.thing : null);
