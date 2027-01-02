import { Flow } from '@kestack/kabuki/fake';
import {
  assistantChat,
  flows as assistant,
} from '../children/actor-tabs/flows/index.ts';
import {
  flows as computers,
  happyPath,
  settings,
} from '../children/actor-tabs/children/actor-computers/flows/index.ts';

export const flows = {
  'assistant-chat': assistantChat,
  'happy-path': Flow.group('Happy path', {
    accounts: happyPath.accounts,
    favourites: happyPath.favourites,
    apps: happyPath.apps,
    computers: happyPath.computers,
    settings: happyPath.settings,
  }),
  computers,
  assistant,
  settings,
};
