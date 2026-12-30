import type { Sections } from '@kestack/workbench/scenario';
import { comeBack } from './cloud/come-back.ts';
import connectWontOpen from './cloud/connect-wont-open.ts';
import { firstVisit } from './cloud/first-visit.ts';
import followALink from './cloud/follow-a-link.ts';
import newVersion from './cloud/new-version.ts';
import signedOutElsewhere from './cloud/signed-out-elsewhere.ts';
import twoAccounts from './cloud/two-accounts.ts';
import { LAPTOP, PHONE } from './shared/index.ts';

export default {
  cloud: {
    name: 'Cloud',
    about: 'The page Connect opens in: it always lets you in, and only you.',
    scenarios: {
      'first-visit': firstVisit(LAPTOP),
      'first-visit-on-a-phone': firstVisit(PHONE),
      'come-back': comeBack(LAPTOP),
      'come-back-on-a-phone': comeBack(PHONE),
      'follow-a-link': followALink,
      'two-accounts': twoAccounts,
      'signed-out-elsewhere': signedOutElsewhere,
      'new-version': newVersion,
      'connect-wont-open': connectWontOpen,
    },
  },
} satisfies Sections;
