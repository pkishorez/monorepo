import { isWithin } from '@kestack/devtools-kabuki/devtools';
import { sessionsIn, sessionsRead } from '../../../../../replica/index.js';
import type { SeenSessions } from '../../../../../replica/index.js';
import { browserTitle } from './browser.js';
import { instanceTitle } from './place.js';
import type { Place } from './place.js';

export interface FakeApp {
  readonly session: string;
  readonly title: string;
  readonly instance: string;
  readonly browser: string | null;
}

export const fakeAppsIn = (
  seen: SeenSessions,
  { apps, instances, browsers }: Place,
  group: string | null,
): ReadonlyArray<FakeApp> => {
  const onFakes = sessionsIn(sessionsRead(seen)).filter(
    ({ isOnFakes, status }) => isOnFakes && status === 'Connected',
  );
  return instances.flatMap((instance) => {
    const app = apps.find(({ id }) => id === instance.app);
    const { placeName } = instance;
    if (app === undefined || app.group !== group || placeName === null)
      return [];
    return onFakes
      .filter(({ name }) => isWithin(name, placeName))
      .map(({ name }) => {
        const browser = browsers.find(({ id }) => id === name);
        const shown =
          browser === undefined
            ? name.replace(`.${placeName}`, '')
            : browserTitle(browser);
        return {
          session: name,
          title: `${instanceTitle(app, instance)} · ${shown}`,
          instance: instance.name,
          browser: browser === undefined ? null : `${browser.number}`,
        };
      });
  });
};
