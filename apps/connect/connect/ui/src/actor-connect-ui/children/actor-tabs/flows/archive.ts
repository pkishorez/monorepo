import { Act, Locator } from '@kestack/kabuki/fake';
import type { Ask } from './asks.ts';
import {
  archive,
  AWAY,
  button,
  chats,
  facts,
  goesBack,
  inChat,
  press,
} from './places.ts';
import type { Chat } from './places.ts';
import { away, cutsLine, restoresLine } from './trouble.ts';

const { label, role, text } = Locator;

const chooses = ({ prompt }: Chat, name: string) => [
  Act.hold(text(prompt)),
  Act.click(role('menuitem', { name })),
];

const archived = (count: number) => button(`Archived, ${count}`);

const JOB = text('1 job still running');

const ASKED = text('Stop it and archive?');

export const archives = (chat: Chat) =>
  chats.step(`Archives “${chat.prompt}”`, {
    do: chooses(chat, 'Archive'),
    see: [button('Undo'), archived(1)],
    needs: [facts.chat(chat)],
    unless: [...AWAY, facts.job(chat), facts.busy(chat)],
    ends: [facts.chat(chat)],
    gives: [facts.archived(chat)],
  });

export const archivesFinished = (...finished: ReadonlyArray<Chat>) =>
  chats.step('Archives all that is finished', {
    about: 'What still works or waits for you stays',
    do: [
      press('More for your chats'),
      Act.click(
        role('menuitem', { name: `Archive ${finished.length} finished chats` }),
      ),
    ],
    see: [
      archived(finished.length),
      text('Working…'),
      ...finished.map(({ prompt }) => text(prompt).absent()),
    ],
    needs: finished.map(facts.chat),
    unless: AWAY,
    ends: finished.map(facts.chat),
    gives: finished.map(facts.archived),
  });

export const opensArchive = (...inIt: ReadonlyArray<Chat>) =>
  chats.step(
    `Opens the archive, and finds ${inIt.map(({ prompt }) => `“${prompt}”`).join(' and ')}`,
    {
      do: [Act.click(archived(inIt.length))],
      to: archive,
      see: [...inIt.map(({ prompt }) => text(prompt)), button('Delete all')],
      needs: inIt.map(facts.archived),
    },
  );

export const readsArchived = (ask: Ask) =>
  archive.step(`Reads “${ask.prompt}” again`, {
    do: [Act.click(text(ask.prompt)), Act.waitFor(text(ask.ends))],
    to: inChat(ask),
    see: [
      text('This chat is archived.'),
      button('Bring back'),
      button('Send reply').absent(),
    ],
    needs: [facts.archived(ask)],
  });

export const bringsBackToGoOn = (chat: Chat) =>
  inChat(chat).step('Brings it back, to go on', {
    do: [press('Bring back')],
    see: [text('This chat is archived.').absent(), label('Reply')],
    needs: [facts.archived(chat)],
    unless: AWAY,
    ends: [facts.archived(chat)],
    gives: [facts.chat(chat)],
  });

const DELETED = 'a chat that was just deleted';

export const deletes = (chat: Chat) =>
  archive.step(`Deletes “${chat.prompt}” for good`, {
    do: [
      ...chooses(chat, 'Delete'),
      Act.waitFor(text(`“${chat.prompt}” is deleted.`)),
    ],
    see: [button('Undo')],
    needs: [facts.archived(chat)],
    unless: AWAY,
    ends: [facts.archived(chat)],
    gives: [DELETED],
  });

export const undoesDelete = (chat: Chat) =>
  archive.step(`Takes “${chat.prompt}” back`, {
    do: [press('Undo')],
    see: [text(chat.prompt), button('Undo').absent()],
    needs: [DELETED],
    ends: [DELETED],
    gives: [facts.archived(chat)],
  });

export const deletesAll = (...all: ReadonlyArray<Chat>) =>
  archive.step('Deletes all of them', {
    do: [press('Delete all')],
    see: [
      text(`${all.length} chats are deleted.`),
      text('Nothing is archived'),
      button('Delete all').absent(),
    ],
    needs: all.map(facts.archived),
    unless: AWAY,
    ends: all.map(facts.archived),
  });

export const leavesItsJob = (chat: Chat) =>
  inChat(chat).step('Goes back to the chats, while its job runs on', {
    do: [goesBack],
    to: chats,
    see: [text(chat.prompt), JOB],
    gives: [facts.job(chat)],
  });

export const leavesAtRest = (chat: Chat) =>
  inChat(chat).step('Goes back to the chats, and nothing runs any more', {
    do: [goesBack],
    to: chats,
    see: [text(chat.prompt), JOB.absent()],
    ends: [facts.job(chat)],
  });

export const keepsItsJob = (chat: Chat) =>
  chats.step('Wants to archive it, and keeps it after all', {
    do: [
      ...chooses(chat, 'Archive'),
      Act.waitFor(ASKED),
      press('Keep it'),
      Act.waitFor(ASKED.absent()),
    ],
    see: [JOB, button('Undo').absent()],
    needs: [facts.job(chat)],
    unless: AWAY,
  });

export const stopsAndArchives = (chat: Chat) =>
  chats.step('Stops it, and archives it', {
    do: [...chooses(chat, 'Archive'), press('Stop and archive')],
    see: [archived(1), JOB.absent(), text(chat.prompt).absent()],
    needs: [facts.job(chat)],
    unless: AWAY,
    ends: [facts.job(chat), facts.chat(chat)],
    gives: [facts.archived(chat)],
  });

export const archivesAway = (chat: Chat) =>
  chats.step(`The line drops, and you archive “${chat.prompt}”`, {
    about: 'It waits in the archive until the Computer is back',
    do: [
      ...cutsLine,
      Act.waitFor(away),
      ...chooses(chat, 'Archive'),
      press('Archived, 1'),
    ],
    to: archive,
    see: [text(chat.prompt), text('In queue')],
    needs: [facts.chat(chat)],
    unless: [...AWAY, facts.job(chat), facts.busy(chat)],
    ends: [facts.chat(chat)],
    gives: [facts.archived(chat), facts.noLine],
  });

export const isArchivedLater = (chat: Chat) =>
  archive.step('The line is back, and it is archived', {
    do: restoresLine,
    see: [text(chat.prompt), text('In queue').absent()],
    needs: [facts.archived(chat), facts.noLine],
    ends: [facts.noLine],
  });
