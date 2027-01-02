import { Act, Locator } from '@kestack/kabuki/fake';
import { macbook, voice } from '../../../../fakes/index.ts';
import { trip } from './asks.ts';
import type { Question } from './asks.ts';
import {
  AWAY,
  button,
  chats,
  facts,
  inChat,
  onMacbook,
  press,
} from './places.ts';
import { isDone, waitsFor } from './talking.ts';
import { cutsLine, away, restoresLine } from './trouble.ts';

const { label, text } = Locator;

const MISSED = 'a question without an answer';

const ANSWERED = 'an answer to each question';

const QUEUED = 'an answer that is not sent yet';

const NOT_SENT = 'Not sent. The Assistant no longer waited for it.';

const inQueue = text('In queue');

export const picks = <Choice extends string>(
  question: Question<Choice>,
  choice: NoInfer<Choice>,
) =>
  inChat(question).step(`Picks “${choice}”`, {
    do: [
      Act.click(text(choice)),
      press('Send'),
      waitsFor(question.replies[choice]),
    ],
    see: [text(choice), ...isDone(question.replies[choice])],
    unless: AWAY,
    ends: [facts.question(question)],
  });

export const answersInWords = <Choice extends string>(
  question: Question<Choice>,
  words: NoInfer<Choice>,
) =>
  inChat(question).step(`Answers “${words}”`, {
    do: [
      Act.type(label('Your own answer'), words),
      press('Send'),
      waitsFor(question.replies[words]),
    ],
    see: [text(words), ...isDone(question.replies[words])],
    unless: AWAY,
    ends: [facts.question(question)],
  });

export const skips = (question: Question) =>
  inChat(question).step('Skips the question', {
    do: [press('Skip'), waitsFor(question.replies.skipped)],
    see: [text('Skipped'), ...isDone(question.replies.skipped)],
    unless: AWAY,
    ends: [facts.question(question)],
  });

export const seesWaiting = (question: Question) =>
  chats.step(`Sees “${question.prompt}” wait for an answer`, {
    do: [Act.waitFor(text('Waiting for your answer'))],
    unless: AWAY,
    gives: [facts.question(question)],
    ends: [facts.busy(question)],
  });

export const passesOne = inChat(trip).step('Answers two of the three', {
  about: 'Nothing holds you at a question, and the last one says what is open',
  do: [
    Act.click(text('By the sea')),
    press('Next'),
    waitsFor('Question 2 of 3'),
    press('Next'),
    waitsFor('Question 3 of 3'),
    Act.click(text('By train')),
  ],
  see: [text('Question 2 has no answer yet'), button('Send anyway')],
  needs: [facts.question(trip)],
  unless: [...AWAY, MISSED, ANSWERED],
  gives: [MISSED],
});

export const answersMissed = inChat(trip).step(
  'Goes back to the one without an answer, and picks two',
  {
    do: [
      press('Go to question 2'),
      waitsFor('Question 2 of 3'),
      Act.click(text('Walk')),
      Act.click(text('Eat well')),
    ],
    see: [button('Next'), button('Send')],
    needs: [MISSED],
    ends: [MISSED],
    gives: [ANSWERED],
  },
);

export const makesSmall = inChat(trip).step(
  'Makes it small, and opens it again',
  {
    about: 'The answers are kept',
    do: [
      press('Make it small'),
      waitsFor('Waiting for you · 3 of 3 answered'),
      press('Open “What do you like to do?”'),
      waitsFor('Question 2 of 3'),
    ],
    see: [button('Send')],
    needs: [ANSWERED],
  },
);

export const sendsAll = inChat(trip).step('Sends all three', {
  do: [press('Send'), waitsFor(trip.replies.all)],
  see: [text('Eat well'), ...isDone(trip.replies.all)],
  needs: [ANSWERED],
  unless: AWAY,
  ends: [ANSWERED, facts.question(trip)],
});

export const sendsAnyway = inChat(trip).step('Sends it anyway', {
  do: [press('Send anyway'), waitsFor(trip.replies.some)],
  see: [text('Skipped'), ...isDone(trip.replies.some)],
  needs: [MISSED],
  unless: AWAY,
  ends: [MISSED, facts.question(trip)],
});

export const answersByTalking = <Choice extends string>(
  question: Question<Choice>,
  words: NoInfer<Choice>,
) =>
  inChat(question).step(`Says the answer: “${words}”`, {
    do: [
      voice.do.SayNext({ text: words }),
      press('Talk to answer'),
      waitsFor(words),
      press('Accept'),
      Act.waitFor(label('Your own answer').hasValue(words)),
      press('Send'),
      waitsFor(question.replies[words]),
    ],
    see: [text(words), ...isDone(question.replies[words])],
    needs: [facts.question(question)],
    unless: [...AWAY, facts.noMicrophone],
    ends: [facts.question(question)],
  });

export const stopsInstead = (question: Question) =>
  inChat(question).step('Stops it, in place of an answer', {
    do: [press('Stop the Assistant')],
    see: [text('Not answered'), ...isDone('You stopped Claude')],
    needs: [facts.question(question)],
    unless: AWAY,
    ends: [facts.question(question)],
  });

export const answersAway = <Choice extends string>(
  question: Question<Choice>,
  choice: NoInfer<Choice>,
) =>
  inChat(question).step(`The line drops, and you pick “${choice}”`, {
    about: 'The answer waits for the Computer',
    do: [
      ...cutsLine,
      Act.waitFor(away),
      Act.click(text(choice)),
      press('Send'),
    ],
    see: [
      inQueue,
      text(choice),
      text('Thinking…').absent(),
      button('Make it small').absent(),
    ],
    needs: [facts.question(question)],
    unless: AWAY,
    gives: [facts.noLine, QUEUED],
  });

export const answerIsSent = <Choice extends string>(
  question: Question<Choice>,
  choice: NoInfer<Choice>,
) =>
  inChat(question).step('The line is back, and the answer is sent', {
    do: [...restoresLine, waitsFor(question.replies[choice])],
    see: [inQueue.absent(), ...isDone(question.replies[choice])],
    needs: [QUEUED],
    ends: [QUEUED, facts.noLine, facts.question(question)],
  });

export const answerIsLate = <Choice extends string>(
  question: Question<Choice>,
  choice: NoInfer<Choice>,
) =>
  inChat(question).step(
    `${macbook.name} restarted meanwhile, and your answer is too late`,
    {
      about: 'What you picked stays, and says that it was not sent',
      do: [
        onMacbook(macbook.power.do.TurnOff()),
        onMacbook(macbook.power.do.TurnOn()),
        ...restoresLine,
        waitsFor(NOT_SENT),
      ],
      see: [
        text(choice),
        inQueue.absent(),
        away.absent(),
        button('Make it small').absent(),
      ],
      needs: [QUEUED],
      ends: [QUEUED, facts.noLine, facts.question(question)],
    },
  );
