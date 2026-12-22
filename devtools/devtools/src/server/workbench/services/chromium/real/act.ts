import type { Page } from 'playwright-core';
import type { BrowserAct } from '../../../rpc/workbench/contract/index.js';

const HELD = ['Shift', 'Control', 'Alt', 'Meta'];

const isOneCharacter = (key: string) => [...key].length === 1;

const once = async (page: Page, act: BrowserAct): Promise<unknown> => {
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
      return mouse.wheel(act.x, act.y);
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

export const actOn = async (page: Page, acts: ReadonlyArray<BrowserAct>) => {
  for (const act of acts) await once(page, act).catch(() => undefined);
};
