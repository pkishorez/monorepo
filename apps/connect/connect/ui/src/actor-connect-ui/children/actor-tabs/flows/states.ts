import type { Word } from '@kestack/plugin-voice';
import { Flow } from '@kestack/kabuki/fake';
import { Composer } from '../children/actor-composer/index.ts';
import { noChats } from './openings.ts';

const short = 'Plan my week';

const long =
  'Plan my week around three walks by the sea, keep Sunday free for lunch with my parents, and leave me an hour every morning to read before anything else begins. Put the long walk on the driest day.';

const spoken = (text: string): ReadonlyArray<Word> =>
  text.split(' ').map((word, at) => ({
    text: word,
    atMs: at * 300,
    endMs: at * 300 + 250,
  }));

const said = {
  words: spoken('Plan my week around three'),
  draft: spoken('walks'),
};

const saidMore = { words: spoken(long), draft: [] };

const talkId = 'a-talk';

const finishing = { _tag: 'Finishing', talkId, ...said } as const;

const lost = {
  noteId: 'a-note',
  why: 'The words could not be written down.',
  words: said.words,
  draft: [],
};

export const bar = Flow.states('The bar', Composer, {
  at: noChats,
  states: [
    { name: 'Empty' },
    { name: 'Typing', model: { text: short, isTyping: true } },
    { name: 'Long text', model: { text: long, isTyping: true } },
    { name: 'Not typing', model: { text: long } },
    { name: 'Starting', state: { _tag: 'Starting', talkId } },
    {
      name: 'Starting, to say more',
      model: { text: short },
      state: { _tag: 'Starting', talkId },
    },
    {
      name: 'Listening',
      state: { _tag: 'Talking', talkId, words: [], draft: [], preparing: null },
    },
    {
      name: 'Talking',
      state: { _tag: 'Talking', talkId, ...said, preparing: null },
    },
    {
      name: 'Opened up',
      model: { isUnfolded: true },
      state: { _tag: 'Talking', talkId, ...saidMore, preparing: null },
    },
    {
      name: 'Writing it down',
      state: { ...finishing, next: { _tag: 'Keep' } },
    },
    {
      name: 'Sending',
      state: {
        ...finishing,
        next: {
          _tag: 'Send',
          chatId: 'a-chat',
          promptId: 'first',
          computerId: 'ada-macbook',
        },
      },
    },
    { name: 'Couldn’t write it', state: { _tag: 'Unwritten', ...lost } },
    { name: 'Writing it again', state: { _tag: 'Rewriting', ...lost } },
    { name: 'No microphone', props: { hasMicrophone: false } },
    {
      name: 'Choosing a model',
      props: { drawer: 'Model' },
      children: { model: { model: { tab: 'claude' } } },
    },
    {
      name: 'Choosing a Favourite',
      props: { drawer: 'Model' },
      children: { model: { model: { tab: 'favourites' } } },
    },
  ],
});
