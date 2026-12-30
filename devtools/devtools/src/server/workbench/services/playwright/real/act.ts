import type { Page } from 'playwright-core';
import type { BrowserAct } from '../../../rpc/workbench/contract/index.js';

const HELD = ['Shift', 'Control', 'Alt', 'Meta'];

const isOneCharacter = (key: string) => [...key].length === 1;

interface Place {
  readonly x: number;
  readonly y: number;
}

interface Hand {
  readonly hasWheel: boolean;
  readonly at: Place;
}

const scrollUnder = ({
  at,
  by,
}: {
  readonly at: Place;
  readonly by: Place;
}) => {
  let under = document.elementFromPoint(at.x, at.y);
  while (under !== null) {
    const { overflowX, overflowY } = getComputedStyle(under);
    const { scrollHeight, clientHeight, scrollWidth, clientWidth } = under;
    if (
      (by.y !== 0 &&
        /auto|scroll/.test(overflowY) &&
        scrollHeight > clientHeight) ||
      (by.x !== 0 && /auto|scroll/.test(overflowX) && scrollWidth > clientWidth)
    )
      break;
    under = under.parentElement;
  }
  (under ?? document.scrollingElement)?.scrollBy(by.x, by.y);
};

const once = async (
  page: Page,
  act: BrowserAct,
  { hasWheel, at }: Hand,
): Promise<unknown> => {
  const { keyboard, mouse } = page;
  switch (act._tag) {
    case 'Moved':
      return mouse.move(act.x, act.y);
    case 'Pressed':
      await mouse.move(act.x, act.y);
      return mouse.down({ button: act.button, clickCount: act.clicks });
    case 'Released':
      await mouse.move(act.x, act.y);
      return mouse.up({ button: act.button, clickCount: act.clicks });
    case 'Scrolled':
      return hasWheel
        ? mouse.wheel(act.x, act.y)
        : page.evaluate(scrollUnder, { at, by: act });
    case 'KeyPressed':
      return keyboard
        .down(act.key)
        .catch(() =>
          isOneCharacter(act.key) ? keyboard.insertText(act.key) : undefined,
        );
    case 'KeyReleased':
      return keyboard.up(act.key);
    case 'TextPasted':
      return keyboard.insertText(act.text);
    case 'Left':
      for (const key of HELD) await keyboard.up(key);
      return undefined;
    case 'WentBack':
      return page.goBack({ waitUntil: 'commit' });
    case 'Reloaded':
      return page.reload({ waitUntil: 'commit' });
  }
};

const isPointed = (act: BrowserAct) =>
  act._tag === 'Moved' || act._tag === 'Pressed' || act._tag === 'Released';

export const handOn = ({ hasWheel }: Pick<Hand, 'hasWheel'>) => {
  let at: Place = { x: 0, y: 0 };
  return async (page: Page, acts: ReadonlyArray<BrowserAct>) => {
    for (const act of acts) {
      if (isPointed(act)) at = act;
      await once(page, act, { hasWheel, at }).catch(() => undefined);
    }
  };
};
