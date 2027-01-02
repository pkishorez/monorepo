import { Act, Locator } from '@kestack/kabuki/fake';
import {
  accounts,
  disk,
  macbook,
  net,
  uploadFiles,
} from '../../../../fakes/index.ts';
import type { Ask } from './asks.ts';
import {
  button,
  CANT_TYPE,
  chats,
  facts,
  inChat,
  onMacbook,
  press,
  words,
} from './places.ts';
import type { Chat } from './places.ts';
import { asksIn, isRead, waitsFor, writes } from './talking.ts';

const { label, text } = Locator;

const PICTURE =
  'iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAFElEQVR42mP4tiL625JohhPhUScrogApNwX+zhv8JwAAAABJRU5ErkJggg==';

const SMALL_FILE = 64 * 1024;

export const report = new File(
  [new Uint8Array(SMALL_FILE).fill(1)],
  'Report.pdf',
  { type: 'application/pdf' },
);

export const notes = new File(['Pasta, lemon, peas'], 'Notes.txt', {
  type: 'text/plain',
});

export const sunset = new File(
  [Uint8Array.from(atob(PICTURE), (letter) => letter.charCodeAt(0))],
  'Sunset.png',
  { type: 'image/png' },
);

const lines = [macbook.address, macbook.launcher].map((host) => ({ host }));

const cuts = lines.map((line) => net.do.Cut(line));

const restores = lines.map((line) => net.do.Restore(line));

const AWAY = text(`${macbook.name} is away`);

const WHEN_BACK = text(`Sent when ${macbook.name} is back`);

const BEHIND = text('Sent after the message before it');

const FULL = "This Computer's disk is full";

const coming = text('Uploading, 0%');

const waiting = ({ prompt }: Chat) => `“${prompt}” waiting for its files`;

const noRoom = 'a full disk';

const chooses = (...files: ReadonlyArray<File>) => [
  Act.choose(label('Add files'), files),
  ...files.map(({ name }) => Act.waitFor(button(`Remove ${name}`))),
];

const answers = ({ answer }: Ask) =>
  onMacbook(accounts.do.Answer({ parts: answer }));

const attached = words.forNew;

export const adds = (...files: ReadonlyArray<File>) =>
  chats.step(`Adds ${files.map(({ name }) => name).join(' and ')}`, {
    do: [onMacbook(uploadFiles.do.HoldParts()), ...chooses(...files)],
    to: attached,
    see: [button('Start a chat')],
    unless: CANT_TYPE,
    gives: [facts.words],
  });

export const drops = (file: File) =>
  attached.step(`Drops ${file.name} on the chat`, {
    do: [
      Act.drop(label('Ask the Assistant'), [file]),
      Act.waitFor(button(`Remove ${file.name}`)),
    ],
    needs: [facts.words],
  });

export const sendsBeforeItIsThere = (ask: Ask, { name }: File) =>
  attached.step(`Sends “${ask.prompt}” while ${name} uploads`, {
    about: 'It is sent by itself once the file is there',
    do: [writes(ask.prompt), press('Start a chat')],
    to: inChat(ask),
    see: [text('Uploading, 0%'), button('Cancel')],
    needs: [facts.words],
    gives: [facts.chat(ask), waiting(ask)],
    ends: [facts.words],
  });

export const arrives = (ask: Ask) =>
  inChat(ask).step('It arrives, and the message is sent', {
    do: [
      answers(ask),
      onMacbook(uploadFiles.do.LetPartsGo()),
      waitsFor(ask.ends),
    ],
    see: [button('Cancel').absent(), ...isRead(ask)],
    needs: [waiting(ask)],
    unless: [facts.noLine],
    ends: [waiting(ask)],
  });

export const pastesAndSays = (
  ask: Ask,
  file: File,
  { to: chat }: { readonly to: Chat },
) =>
  inChat(chat).step(`Pastes ${file.name}, and says “${ask.prompt}”`, {
    about: ask.about,
    do: [
      Act.paste(label('Reply'), [file]),
      Act.waitFor(button(`Remove ${file.name}`)),
      ...asksIn(ask),
      waitsFor(ask.ends),
    ],
    see: [text(file.name), ...isRead(ask)],
    unless: [waiting(chat), facts.noLine],
    gives: [facts.said(ask, chat)],
  });

export const removes = ({ name }: File) =>
  attached.step(`Removes ${name} while it uploads`, {
    do: [press(`Remove ${name}`)],
    see: [button(`Remove ${name}`).absent()],
    needs: [facts.words],
  });

export const sendsWithFiles = (ask: Ask, { sees }: { readonly sees: File }) =>
  attached.step(`Sends “${ask.prompt}” with ${sees.name}`, {
    do: [
      onMacbook(uploadFiles.do.LetPartsGo()),
      answers(ask),
      writes(ask.prompt),
      press('Start a chat'),
      waitsFor(ask.ends),
    ],
    to: inChat(ask),
    see: [text(sees.name), ...isRead(ask)],
    needs: [facts.words],
    gives: [facts.chat(ask)],
    ends: [facts.words],
  });

export const sendsAtOnce = (ask: Ask, file: File) =>
  chats.step(`Adds ${file.name}, and sends “${ask.prompt}” at once`, {
    about: 'It is sent by itself once the file is there',
    do: [
      onMacbook(uploadFiles.do.HoldParts()),
      ...chooses(file),
      writes(ask.prompt),
      press('Start a chat'),
    ],
    to: inChat(ask),
    see: [coming, text(file.name), button('Cancel')],
    unless: CANT_TYPE,
    gives: [facts.chat(ask), waiting(ask)],
  });

export const saysBehind = (more: Chat, chat: Chat) =>
  inChat(chat).step(`Says “${more.prompt}”, which waits behind it`, {
    do: [Act.type(label('Reply'), more.prompt), press('Send reply')],
    see: [coming, text(more.prompt), BEHIND],
    needs: [waiting(chat)],
    gives: [facts.said(more, chat)],
  });

export const findsItSent = (ask: Ask, more: Chat) =>
  chats.step(`The file arrives, and “${ask.prompt}” was sent`, {
    do: [
      Act.waitFor(text('Uploading')),
      answers(ask),
      onMacbook(uploadFiles.do.LetPartsGo()),
      Act.waitFor(text('Uploading').absent()),
      Act.click(text(ask.prompt)),
      waitsFor(ask.ends),
    ],
    to: inChat(ask),
    see: [text(more.prompt), BEHIND.absent(), ...isRead(ask)],
    needs: [waiting(ask)],
    ends: [waiting(ask)],
  });

export const lineDropsMeanwhile = (chat: Chat) =>
  inChat(chat).step(`The line to ${macbook.name} drops while it uploads`, {
    do: [...cuts, Act.waitFor(AWAY)],
    see: [WHEN_BACK, button('Cancel')],
    needs: [waiting(chat)],
    gives: [facts.noLine],
  });

export const goesOnAndIsSent = (ask: Ask) =>
  inChat(ask).step('The line is back, and it goes on', {
    do: [
      answers(ask),
      onMacbook(uploadFiles.do.LetPartsGo()),
      ...restores,
      waitsFor(ask.ends),
    ],
    see: [WHEN_BACK.absent(), ...isRead(ask)],
    needs: [facts.noLine, waiting(ask)],
    ends: [facts.noLine, waiting(ask)],
  });

export const losesAPart = (ask: Ask) =>
  inChat(ask).step('Half of a part is lost, and it goes on', {
    do: [
      answers(ask),
      onMacbook(uploadFiles.do.DropNext()),
      onMacbook(uploadFiles.do.LetPartsGo()),
      waitsFor(ask.ends),
    ],
    see: isRead(ask),
    needs: [waiting(ask)],
    unless: [facts.noLine],
    ends: [waiting(ask)],
  });

export const sendsWhileAway = (ask: Ask, file: File) =>
  chats.step(`Sends “${ask.prompt}” with ${file.name} while it is away`, {
    do: [
      onMacbook(uploadFiles.do.HoldParts()),
      ...cuts,
      Act.waitFor(AWAY),
      ...chooses(file),
      writes(ask.prompt),
      press('Start a chat'),
    ],
    to: inChat(ask),
    see: [WHEN_BACK, text(file.name)],
    unless: CANT_TYPE,
    gives: [facts.chat(ask), facts.noLine, waiting(ask)],
  });

export const cancels = (ask: Ask, file: File) =>
  inChat(ask).step('Cancels it, and has it all back', {
    do: [press('Cancel'), Act.waitFor(button(`Remove ${file.name}`))],
    to: attached,
    see: [label('Ask the Assistant').hasValue(ask.prompt)],
    needs: [waiting(ask)],
    gives: [facts.words],
    ends: [facts.chat(ask), waiting(ask)],
  });

export const diskIsFull = (file: File) =>
  chats.step(`Adds ${file.name}, and the disk is full`, {
    do: [
      onMacbook(disk.do.Fill()),
      ...chooses(file),
      Act.waitFor(button(`Upload ${file.name} again`)),
    ],
    to: attached,
    see: [text(`“${file.name}”: ${FULL}`), button('Start a chat').absent()],
    unless: CANT_TYPE,
    gives: [facts.words, noRoom],
  });

export const triesAgainWithRoom = ({ name }: File) =>
  attached.step(`Makes room, and tries ${name} again`, {
    do: [onMacbook(disk.do.Free()), press(`Upload ${name} again`)],
    see: [button('Start a chat'), button(`Upload ${name} again`).absent()],
    needs: [noRoom],
    ends: [noRoom],
  });

export const diskFillsMeanwhile = (chat: Chat, { name }: File) =>
  inChat(chat).step('The disk fills while it uploads', {
    do: [
      onMacbook(disk.do.Fill()),
      onMacbook(uploadFiles.do.LetPartsGo()),
      Act.waitFor(button('Try again')),
    ],
    see: [text(`“${name}”: ${FULL}`), button('Cancel')],
    needs: [waiting(chat)],
    gives: [noRoom],
  });

export const isSentWithRoom = (ask: Ask) =>
  inChat(ask).step('Makes room, and uploads it again', {
    do: [
      onMacbook(disk.do.Free()),
      answers(ask),
      press('Try again'),
      waitsFor(ask.ends),
    ],
    see: isRead(ask),
    needs: [noRoom, waiting(ask)],
    ends: [noRoom, waiting(ask)],
  });

export const sendsOnlyAPicture = chats.step('Sends a picture without words', {
  do: [
    ...chooses(sunset),
    press('Start a chat'),
    Act.waitFor(button(sunset.name)),
    Act.waitFor(text('Uploading, 0%').absent()),
  ],
  to: inChat({ prompt: sunset.name }),
  see: [button('Cancel').absent()],
  unless: CANT_TYPE,
  gives: [facts.chat({ prompt: sunset.name })],
});
