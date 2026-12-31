import { DURATIONS, EASINGS } from '../motion/index.ts';
import { isMotionReduced } from '../reduce-motion/index.ts';
import { setKeyboard } from './keyboard.ts';

const SEEN = 1;

const SHRUNK = 120;

const FIELD = 'input,textarea,[contenteditable]:not([contenteditable="false"])';

const RIDES = '[data-keyboard-rides]';

type ShellKeyboardEvent = Event & { readonly keyboardHeight?: number };

const glide = (rider: Element, by: number) => {
  if (Math.abs(by) <= SEEN || isMotionReduced()) return;
  const [, , { ms: duration }] = DURATIONS;
  const [{ curve }] = EASINGS;
  rider.animate(
    [{ transform: `translateY(${-by}px)` }, { transform: 'none' }],
    { duration, easing: `cubic-bezier(${curve.join()})` },
  );
};

const topOf = (element: Element) => element.getBoundingClientRect().top;

const makeRoom = (height: number) => {
  const riders = [...document.querySelectorAll(RIDES)];
  const before = riders.map(topOf);
  setKeyboard(height);
  for (const [index, rider] of riders.entries())
    glide(rider, topOf(rider) - before[index]!);
};

/**
 * Follows the keyboard until the returned function is called.
 *
 * In an app's shell, the shell says as the keyboard starts to move, and the
 * page makes room for it. A browser moves the whole page itself, so there the
 * page makes none.
 */
export const watchKeyboard = (): (() => void) => {
  if (typeof window === 'undefined') return () => undefined;
  const tallest = { width: window.innerWidth, height: window.innerHeight };
  let fromShell = false;

  const shown = (event: Event) => {
    fromShell = true;
    makeRoom((event as ShellKeyboardEvent).keyboardHeight ?? 0);
  };

  const hidden = () => {
    fromShell = true;
    makeRoom(0);
  };

  const resized = () => {
    if (fromShell) return;
    const { innerWidth: width, innerHeight: height } = window;
    if (width !== tallest.width) Object.assign(tallest, { width, height });
    tallest.height = Math.max(tallest.height, height);
    setKeyboard(
      0,
      tallest.height - height > SHRUNK &&
        window.matchMedia?.('(pointer: coarse)').matches === true &&
        document.activeElement?.matches(FIELD) === true,
    );
  };

  addEventListener('keyboardWillShow', shown);
  addEventListener('keyboardWillHide', hidden);
  addEventListener('resize', resized);
  return () => {
    removeEventListener('keyboardWillShow', shown);
    removeEventListener('keyboardWillHide', hidden);
    removeEventListener('resize', resized);
  };
};
