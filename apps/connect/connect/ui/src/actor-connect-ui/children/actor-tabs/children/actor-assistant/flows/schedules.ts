import { Act, Locator } from '@kestack/kabuki/fake';
import { offers } from './asks.ts';
import type { Offer } from './asks.ts';
import { AWAY, button, inChat, press } from './places.ts';
import { asksAndIsAsked, decides } from './talking.ts';

const { role, text } = Locator;

const NEWS = 'Sum up the news';

const PLANNED = 'the news, planned';

const PAUSED = 'the news, paused';

const REMOVED = 'the news, removed';

const AT_NINE = 'Every day at 09:00';

const AT_TEN = 'Every day at 10:00';

const GONE = 'Not scheduled any more';

const isOn = role('switch', { name: NEWS });

const newsFor = (prompt: string) =>
  offers({
    prompt,
    about: 'Claude offers to do it every day, and waits',
    answer: [
      {
        uses: 'schedule',
        args: {
          what: NEWS,
          days: [
            'Monday',
            'Tuesday',
            'Wednesday',
            'Thursday',
            'Friday',
            'Saturday',
            'Sunday',
          ],
          time: '09:00',
        },
      },
    ],
    ends: 'Schedule this?',
    replies: { done: 'It is planned.', refused: 'Then I leave it.' },
  });

export const news = newsFor('Tell me the news every day');

export const laterNews = newsFor('Could you read me the news?');

export const noNews = newsFor('Should I follow the news?');

export const asksToSchedule = (offer: Offer) =>
  asksAndIsAsked(offer, {
    see: [
      text(AT_NINE),
      button('Schedule it'),
      button('Another time'),
      button('No'),
    ],
  });

const picksTen = [
  Act.click(role('combobox', { name: 'Time' })),
  Act.click(role('option', { name: '10:00' })),
];

export const schedules = decides(news, 'Says yes to every day at nine', {
  do: [press('Schedule it')],
  reply: 'done',
  see: [text(AT_NINE), isOn, button('Change')],
  gives: [PLANNED],
});

export const schedulesLater = decides(laterNews, 'Says yes, but at ten', {
  do: [press('Another time'), ...picksTen, press('Schedule it then')],
  reply: 'done',
  see: [text(AT_TEN), isOn],
});

export const doesNotSchedule = decides(noNews, 'Says no', {
  do: [press('No')],
  reply: 'refused',
  see: [isOn.absent()],
});

export const pauses = inChat(news).step('Pauses it on the card', {
  do: [Act.click(isOn), Act.waitFor(text(`Paused · ${AT_NINE}`))],
  see: [isOn],
  needs: [PLANNED],
  unless: [...AWAY, PAUSED],
  gives: [PAUSED],
});

export const goesOn = inChat(news).step('Turns it on again', {
  do: [Act.click(isOn), Act.waitFor(text(AT_NINE))],
  see: [isOn],
  needs: [PAUSED],
  unless: AWAY,
  ends: [PAUSED],
});

export const movesToTen = inChat(news).step('Moves it to ten on the card', {
  do: [press('Change'), ...picksTen, press('Save'), Act.waitFor(text(AT_TEN))],
  see: [isOn],
  needs: [PLANNED],
  unless: [...AWAY, PAUSED],
});

export const removes = inChat(news).step('Removes it on the card', {
  do: [press('Change'), press('Remove'), Act.waitFor(text(GONE))],
  see: [isOn.absent(), button('Undo')],
  needs: [PLANNED],
  unless: AWAY,
  gives: [REMOVED],
  ends: [PLANNED],
});

export const undoesRemoval = inChat(news).step('Undoes it', {
  do: [press('Undo'), Act.waitFor(text(AT_TEN))],
  see: [isOn, text(GONE).absent()],
  needs: [REMOVED],
  unless: AWAY,
  gives: [PLANNED],
  ends: [REMOVED],
});
