import { onAgents } from './agents.ts';
import { onAppsInChat } from './apps-in-chat.ts';
import { onApps } from './apps.ts';
import { onAssistant } from './assistant.ts';
import { accounts, cutOff, signedOut } from './cloud-ui/index.ts';
import { onComputers } from './computers.ts';
import { onLocalApps } from './local-apps.ts';
import { ada, button, computers, scene, signIn, text } from './shared/index.ts';
import { routing } from './routing.ts';
import { onSchedules } from './schedules.ts';
import { onUpdates } from './updates.ts';

const opensAsAda = {
  steps: [signIn.already(ada), computers.signIn('Ada-MacBook')],
  see: [text('Ada-MacBook'), button('Assistant')],
};

export const scenes = [
  signedOut,
  cutOff,
  scene.opens('Opens Connect to use its Apps', {
    ...opensAsAda,
    next: onApps,
  }),
  scene.opens('Opens Connect to try an App being built', {
    ...opensAsAda,
    next: onLocalApps,
  }),
  scene.opens('Opens Connect to set up its coding agents', {
    ...opensAsAda,
    next: onAgents,
  }),
  scene.opens('Opens Connect to ask the Assistant', {
    ...opensAsAda,
    next: onAssistant,
  }),
  scene.opens('Opens Connect to ask the Assistant about its Apps', {
    ...opensAsAda,
    next: onAppsInChat,
  }),
  scene.opens('Opens Connect to have the Assistant do things by itself', {
    ...opensAsAda,
    next: onSchedules,
  }),
  scene.opens('Opens Connect to look after its Computers', {
    ...opensAsAda,
    next: onComputers,
  }),
  scene.opens('Opens Connect when something is new', {
    ...opensAsAda,
    next: onUpdates,
  }),
  scene.opens('Opens Connect to change accounts', {
    ...opensAsAda,
    next: accounts,
  }),
  ...routing,
];
