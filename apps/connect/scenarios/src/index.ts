import type { Sections } from '@kestack/workbench/scenario';
import useYourApps from './ai/use-your-apps.ts';
import awayAndBack from './assistant/away-and-back.ts';
import cards from './assistant/cards.ts';
import chooseApps from './assistant/choose-apps.ts';
import firstChat from './assistant/first-chat.ts';
import memory from './assistant/memory.ts';
import missed from './assistant/missed.ts';
import primaryComputer from './assistant/primary-computer.ts';
import schedules from './assistant/schedules.ts';
import setUpAgents from './assistant/set-up-agents.ts';
import severalComputers from './assistant/several-computers.ts';
import removeAComputer from './cleaning-up/remove-a-computer.ts';
import removeAnApp from './cleaning-up/remove-an-app.ts';
import twoAccounts from './cleaning-up/two-accounts.ts';
import scenes from './failures/scenes.ts';
import appsEverywhere from './live/apps-everywhere.ts';
import twoComputers from './live/two-computers.ts';
import twoDevices from './live/two-devices.ts';
import buildYourOwn from './local-apps/build-your-own.ts';
import cloudGoesAway from './offline/cloud-goes-away.ts';
import computerGoesAway from './offline/computer-goes-away.ts';
import crashes from './offline/crashes.ts';
import loseTheNetwork from './offline/lose-the-network.ts';
import openAgain from './offline/open-again.ts';
import realClaude from './real-agents/claude.ts';
import realCodex from './real-agents/codex.ts';
import aVideo from './routing/a-video.ts';
import backAndForward from './routing/back-and-forward.ts';
import links from './routing/links.ts';
import movingAround from './routing/moving-around.ts';
import addAnApp from './starting/add-an-app.ts';
import firstTime from './starting/first-time.ts';
import newVersion from './updates/new-version.ts';

export default {
  starting: {
    name: 'Getting started',
    about: 'From signed out to an App that runs on your own Computer.',
    scenarios: { 'first-time': firstTime, 'add-an-app': addAnApp },
  },
  live: {
    name: 'Live',
    about: 'What happens on one device shows on the others within a second.',
    scenarios: {
      'two-devices': twoDevices,
      'apps-everywhere': appsEverywhere,
      'two-computers': twoComputers,
    },
  },
  routing: {
    name: 'Routing',
    about:
      'Every place has an address: Back, Forward, a reload and a link all land where they say.',
    scenarios: {
      'back-and-forward': backAndForward,
      links,
      'moving-around': movingAround,
      'a-video': aVideo,
    },
  },
  ai: {
    name: 'With an AI',
    about:
      'An AI you use, such as Claude, works in your Apps once you allow it.',
    scenarios: { 'use-your-apps': useYourApps },
  },
  assistant: {
    name: 'Assistant',
    about:
      'The coding agents on your Computers, and the Assistant that works with them.',
    scenarios: {
      'set-up-agents': setUpAgents,
      'first-chat': firstChat,
      'primary-computer': primaryComputer,
      'choose-apps': chooseApps,
      'several-computers': severalComputers,
      cards,
      schedules,
      missed,
      memory,
      'away-and-back': awayAndBack,
    },
  },
  'real-agents': {
    name: 'Real agents',
    about:
      'The Claude and the Codex signed in on this Mac do one small thing each. It counts towards your plan.',
    scenarios: { 'real-claude': realClaude, 'real-codex': realCodex },
  },
  'local-apps': {
    name: 'Local Apps',
    about:
      'An App in a folder on your Computer, built there and reloaded as you change it.',
    scenarios: { 'build-your-own': buildYourOwn },
  },
  offline: {
    name: 'Offline, and back',
    about:
      'Something goes away while you use it. You keep what you had, and it catches up with no reload.',
    scenarios: {
      'open-again': openAgain,
      'lose-the-network': loseTheNetwork,
      'computer-goes-away': computerGoesAway,
      crashes,
      'cloud-goes-away': cloudGoesAway,
    },
  },
  updates: {
    name: 'Updates',
    about:
      'A new version of the page arrives while people use it, and nothing breaks.',
    scenarios: { 'new-version': newVersion },
  },
  'cleaning-up': {
    name: 'Cleaning up',
    about:
      'What you remove leaves this device at once. What you did not stays.',
    scenarios: {
      'remove-an-app': removeAnApp,
      'remove-a-computer': removeAComputer,
      'two-accounts': twoAccounts,
    },
  },
  failures: {
    name: 'When things go wrong',
    about: 'The moments that are hard to cause for real, on a fake world.',
    scenarios: { scenes },
  },
} satisfies Sections;
