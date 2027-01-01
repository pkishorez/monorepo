import { Flow } from '@kestack/kabuki/fake';
import {
  flows as assistant,
  happyPath as inAssistant,
} from '../children/actor-tabs/flows/index.ts';
import {
  flows as computers,
  happyPath as onComputers,
  settings,
} from '../children/actor-tabs/children/actor-computers/flows/index.ts';

export const flows = {
  'happy-path': Flow.group('Happy path', {
    accounts: onComputers.accounts,
    favourites: onComputers.favourites,
    chats: inAssistant.chats,
    voice: inAssistant.voice,
    apps: onComputers.apps,
    'apps-in-a-chat': inAssistant['apps-in-a-chat'],
    later: inAssistant.later,
    computers: onComputers.computers,
    settings: onComputers.settings,
  }),
  computers,
  assistant,
  settings,
};
