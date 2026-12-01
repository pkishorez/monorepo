import type { InitOf, UpdatesOf } from '@kestack/kabuki/types';
import { retry, setCookies } from './commands.ts';
import {
  browsersOf,
  chosenBrowserOf,
  isBlockedOf,
  type InstanceSetupShape,
} from './shared/index.ts';

export const init: InitOf<typeof InstanceSetupShape> = ({ key }) => ({
  model: { key, sheet: false, browser: null, busy: null, problem: null },
});

export const updates: UpdatesOf<typeof InstanceSetupShape> = {
  SheetOpened: (_, data) =>
    browsersOf(data).length === 0 && !data.model.sheet
      ? {}
      : { model: { sheet: true, problem: null } },
  SheetClosed: (_, { model }) =>
    model.busy === 'cookies' ? {} : { model: { sheet: false, problem: null } },
  BrowserPicked: ({ browser }, data) =>
    data.model.busy !== null || !browsersOf(data).includes(browser)
      ? {}
      : { model: { browser } },
  CookiesAsked: (_, data) => {
    const browser = chosenBrowserOf(data);
    if (data.model.busy !== null || isBlockedOf(data) || browser === null)
      return {};
    return {
      model: { busy: 'cookies', problem: null },
      command: setCookies({ key: data.model.key, browser }),
    };
  },
  RetryAsked: (_, data) =>
    data.model.busy !== null || isBlockedOf(data)
      ? {}
      : {
          model: { busy: 'retry', problem: null },
          command: retry({ key: data.model.key }),
        },
  ProblemDismissed: () => ({ model: { problem: null } }),
  Ended: ({ busy, failed }) => ({
    model: {
      busy: null,
      problem: failed,
      ...(busy === 'cookies' && failed === null ? { sheet: false } : {}),
    },
  }),
};
