import type { BrowserAct } from '../../../../../../replica/index.js';

export const joined = (
  waiting: ReadonlyArray<BrowserAct>,
  act: BrowserAct,
): ReadonlyArray<BrowserAct> => {
  const last = waiting.at(-1);
  const before = waiting.slice(0, -1);
  if (last?._tag === 'Moved' && act._tag === 'Moved') return [...before, act];
  if (last?._tag === 'Scrolled' && act._tag === 'Scrolled')
    return [...before, { ...act, x: last.x + act.x, y: last.y + act.y }];
  return [...waiting, act];
};
