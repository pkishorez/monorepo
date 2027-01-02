import type { Sections } from '@kestack/workbench/scenario';
import signedOutElsewhere from './accounts/signed-out-elsewhere.ts';
import twoAccounts from './accounts/two-accounts.ts';
import { attachFiles } from './assistant/attach-files.ts';
import { comeBack } from './coming-back/come-back.ts';
import { firstVisit } from './getting-in/first-visit.ts';
import followALink from './getting-in/follow-a-link.ts';
import { LAPTOP, PHONE } from './shared/index.ts';
import damagedFile from './updates/damaged-file.ts';
import newVersion from './updates/new-version.ts';
import rescue from './updates/rescue.ts';
import addAnApp from './your-computer/add-an-app.ts';
import makeAnApp from './your-computer/make-an-app.ts';

export default {
  'getting-in': {
    name: 'Getting in',
    about: 'From never having used Connect to having it open on your Computer.',
    scenarios: {
      'first-visit': firstVisit(LAPTOP),
      'first-visit-on-a-phone': firstVisit(PHONE),
      'follow-a-link': followALink,
    },
  },
  'coming-back': {
    name: 'Coming back',
    about: 'You are already in, so it opens at once, even with no network.',
    scenarios: {
      'come-back': comeBack(LAPTOP),
      'come-back-on-a-phone': comeBack(PHONE),
    },
  },
  'your-computer': {
    name: 'Your Computer',
    about: 'What runs on it, and what it is asked to run.',
    scenarios: { 'add-an-app': addAnApp, 'make-an-app': makeAnApp },
  },
  assistant: {
    name: 'The Assistant',
    about: 'What you give it reaches your Computer as it is.',
    scenarios: {
      'attach-files': attachFiles(LAPTOP),
      'attach-files-on-a-phone': attachFiles(PHONE),
    },
  },
  accounts: {
    name: 'Accounts and signing out',
    about: 'Each account keeps to itself, and leaves nothing behind.',
    scenarios: {
      'two-accounts': twoAccounts,
      'signed-out-elsewhere': signedOutElsewhere,
    },
  },
  updates: {
    name: 'Updates and repairs',
    about: 'New versions arrive by themselves, and what breaks can be fixed.',
    scenarios: {
      'new-version': newVersion,
      rescue,
      'damaged-file': damagedFile,
    },
  },
} satisfies Sections;
