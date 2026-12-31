import { Act, Locator } from '@kestack/kabuki/fake';
import type { Ask } from './asks.ts';
import { AWAY, button, inChat, press } from './places.ts';

const { text } = Locator;

const KEPT = 'Remembered for every chat';

const FORGOTTEN = 'Forgotten';

const forgotten = 'a memory that is forgotten';

export const oatMilk: Ask = {
  prompt: 'I only drink oat milk',
  about: 'Claude remembers it, and shows what it keeps',
  answer: [
    { uses: 'remember', args: { text: 'Ada drinks oat milk' } },
    { says: 'Oat milk it is.' },
  ],
  ends: 'Oat milk it is.',
};

export const forgets = inChat(oatMilk).step('Has it forgotten', {
  do: [Act.waitFor(text(KEPT)), press('Forget'), Act.waitFor(text(FORGOTTEN))],
  see: [text('Ada drinks oat milk'), button('Undo')],
  unless: [...AWAY, forgotten],
  gives: [forgotten],
});

export const remembersAgain = inChat(oatMilk).step('Undoes it', {
  do: [press('Undo'), Act.waitFor(text(KEPT))],
  see: [button('Forget'), text(FORGOTTEN).absent()],
  needs: [forgotten],
  unless: AWAY,
  ends: [forgotten],
});
