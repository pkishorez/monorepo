import { Story } from '@kestack/kabuki/fake';
import type { Instance } from '@kestack/kabuki/types';
import { Bots } from '../index.ts';
import {
  approvalsOf,
  botShownOf,
  botsOf,
  catalogueProblemOf,
  heardOf,
  linkOf,
  problemsOf,
  sessionShownOf,
  sessionsOf,
  transcriptOf,
  waitingOf,
} from '../logic/shared/index.ts';

const story = Story.for(Bots);

type Seen = Instance<typeof Bots>;

const MINI = 'mini';

const DIGEST = 'bot-1';

const TIDY = 'bot-2';

const TIDYING = 'session-2';

const ASKED = 'approval-1';

const LINK = 'https://example.com/a-talk';

const sessionState = (id: string) => (seen: Seen) =>
  sessionsOf(seen).find(
    (session) => session.id === id && session.computer === MINI,
  )?.state;

const settled = (seen: Seen) =>
  heardOf(seen) &&
  waitingOf(seen).length === 1 &&
  sessionState('session-1')(seen) === 'done';

const showing = (id: string) => (seen: Seen) => sessionShownOf(seen)?.id === id;

const said = (text: string) => (seen: Seen) =>
  (transcriptOf(seen) ?? []).some(
    (line) => 'text' in line && line.text.includes(text),
  );

const slow = (on: boolean) =>
  Story.control('connect', 'ClaudeSlowsDown', { slow: on });

const answered = (approve: boolean) =>
  story.send({ _tag: 'Answered', computer: MINI, approval: ASKED, approve });

export const stories = [
  story('Opens Bot with a bot waiting for approval', {
    expect: settled,
    next: [
      story('approves removing the cat video', {
        steps: [answered(true)],
        expect: (seen) =>
          sessionState(TIDYING)(seen) === 'done' &&
          waitingOf(seen).length === 0,
        next: [
          story('opens the session', {
            steps: [
              story.send({
                _tag: 'SessionOpened',
                computer: MINI,
                id: TIDYING,
              }),
            ],
            expect: (seen) =>
              showing(TIDYING)(seen) &&
              said('You approved: remove video in Video on Mac mini. Done.')(
                seen,
              ),
          }),
          story('Claude slows down, then runs the Morning digest now', {
            steps: [
              slow(true),
              story.send({ _tag: 'BotOpened', computer: MINI, id: DIGEST }),
              story.send({ _tag: 'RunAsked' }),
            ],
            expect: (seen) => sessionShownOf(seen)?.state === 'running',
            next: [
              story('stops it', {
                steps: [story.send({ _tag: 'StopAsked' })],
                expect: (seen) => sessionShownOf(seen)?.state === 'stopped',
              }),
              story('Claude finishes', {
                steps: [slow(false)],
                expect: (seen) => sessionShownOf(seen)?.state === 'done',
              }),
            ],
          }),
        ],
      }),
      story('declines it', {
        steps: [answered(false)],
        expect: (seen) =>
          sessionState(TIDYING)(seen) === 'done' &&
          approvalsOf(seen).some(
            (approval) => approval.id === ASKED && approval.state === 'told',
          ),
      }),
      story('opens Tidy videos', {
        steps: [story.send({ _tag: 'BotOpened', computer: MINI, id: TIDY })],
        expect: (seen) => botShownOf(seen)?.name === 'Tidy videos',
        next: [
          story('edits it', {
            steps: [story.send({ _tag: 'EditAsked' })],
            expect: (seen) =>
              seen.model.page._tag === 'Editor' &&
              seen.model.draft.name === 'Tidy videos',
            next: [
              story('renames it and saves', {
                steps: [
                  story.send({ _tag: 'NameDrafted', name: 'Tidy my videos' }),
                  story.send({ _tag: 'SaveAsked' }),
                ],
                expect: (seen) =>
                  seen.model.page._tag === 'Bot' &&
                  botShownOf(seen)?.name === 'Tidy my videos',
              }),
            ],
          }),
          story('removes it', {
            steps: [story.send({ _tag: 'RemoveAsked' })],
            expect: (seen) =>
              seen.model.page._tag === 'Bots' &&
              !botsOf(seen).some((bot) => bot.id === TIDY),
          }),
        ],
      }),
    ],
  }),
  story('Opens Bot to take a link shared from another app', {
    expect: settled,
    next: [
      story('gets the link, and asks which bot it is for', {
        steps: [Story.control('connect', 'LinkShared', { url: LINK })],
        expect: (seen) =>
          seen.model.page._tag === 'Bots' && linkOf(seen)?.url === LINK,
        next: [
          story('picks Morning digest and sends it', {
            steps: [
              story.send({ _tag: 'BotOpened', computer: MINI, id: DIGEST }),
              story.send({ _tag: 'SendAsked' }),
            ],
            expect: (seen) =>
              sessionShownOf(seen)?.title === LINK && linkOf(seen) === null,
          }),
          story('cancels it', {
            steps: [story.send({ _tag: 'LinkDropped', id: 'link-1' })],
            expect: (seen) => linkOf(seen) === null,
          }),
        ],
      }),
    ],
  }),
  story('Opens Bot to make a new bot', {
    expect: heardOf,
    next: [
      story('asks for a new bot', {
        steps: [story.send({ _tag: 'NewBotAsked' })],
        expect: (seen) =>
          seen.model.page._tag === 'Editor' &&
          (seen.data?.catalogue?.value?.computers.length ?? 0) === 2,
        next: [
          story('names it, says what it does, ticks Todos and makes it', {
            steps: [
              story.send({ _tag: 'NameDrafted', name: 'Shopping list' }),
              story.send({
                _tag: 'InstructionsDrafted',
                instructions: 'Add “Buy bread” to my to-dos.',
              }),
              story.send({ _tag: 'AppTicked', plugin: 'todos', ticked: true }),
              story.send({ _tag: 'SaveAsked' }),
            ],
            expect: (seen) =>
              seen.model.page._tag === 'Bot' &&
              botShownOf(seen)?.name === 'Shopping list',
          }),
        ],
      }),
    ],
  }),
  story('Opens Bot while things are wrong', {
    expect: heardOf,
    next: [
      story('Claude signs out on the Mac mini, and a run fails', {
        steps: [
          Story.control('connect', 'ClaudeSignsOut', { computer: MINI }),
          story.send({ _tag: 'BotOpened', computer: MINI, id: DIGEST }),
          story.send({ _tag: 'RunAsked' }),
        ],
        expect: (seen) => sessionShownOf(seen)?.state === 'failed',
      }),
      story('the Mac mini goes away', {
        steps: [
          Story.control('connect', 'ComputerGoesAway', { computer: MINI }),
        ],
        expect: (seen) =>
          waitingOf(seen).every((approval) => !approval.online) &&
          waitingOf(seen).length > 0,
      }),
      story('Connect’s Cloud can’t be reached, and a new bot is asked for', {
        steps: [
          Story.control('connect', 'CloudGoesAway', {}),
          story.send({ _tag: 'NewBotAsked' }),
        ],
        expect: (seen) => catalogueProblemOf(seen) !== null,
      }),
    ],
  }),
  story('Opens Bot while Claude is signed out on the MacBook Air', {
    steps: [Story.control('connect', 'ClaudeSignsOut', { computer: 'air' })],
    expect: (seen) =>
      problemsOf(seen).some((problem) => problem.computer === 'MacBook Air'),
  }),
];
