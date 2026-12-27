import { useEffect } from 'react';
import type { ReactNode } from 'react';
import { GestureZone, useForwardSwipe } from '@kestack/use-gesture';
import { motion, useTransform } from 'motion/react';
import { SELECTABLE } from '../../components/shared/index.ts';
import {
  BASE_CLASS,
  DIM_CLASS,
  LAYER_CLASS,
  SCREEN_ZONE_CLASS,
} from './styles.ts';
import { useWithin } from './within.ts';

const ASIDE = -25;

/** The first screen of a Stack, which stays drawn and keeps its place under the next one. */
export function StackScreen({ children }: { readonly children: ReactNode }) {
  const { isWide, wide, gone, next, returnsTo } = useWithin('StackScreen');
  const aside = useTransform(gone, (at) => `${ASIDE * (1 - at)}%`);
  const dim = useTransform(gone, (at) => 1 - at);
  const isCovered = next === 'open' && !(isWide && wide === 'panel');

  useEffect(() => {
    if (isCovered) return;
    const before = returnsTo.current;
    returnsTo.current = null;
    const now = document.activeElement;
    const isFree =
      now === null || now === document.body || now.closest('[inert]') !== null;
    if (isFree && before instanceof HTMLElement && before.isConnected)
      before.focus({ preventScroll: true });
  }, [isCovered, returnsTo]);

  return (
    <GestureZone
      style={isWide || next !== 'kept' ? SELECTABLE : undefined}
      className={SCREEN_ZONE_CLASS}
    >
      <Forward />
      <motion.div
        data-slot="stack-screen"
        inert={isCovered}
        style={{ x: aside }}
        className={BASE_CLASS}
      >
        <div className={LAYER_CLASS}>{children}</div>
        {next !== 'none' && (
          <motion.div
            aria-hidden
            style={{ opacity: dim }}
            className={DIM_CLASS}
          />
        )}
      </motion.div>
    </GestureZone>
  );
}

function Forward() {
  const { isWide, next, sheet } = useWithin('StackScreen');
  const swipe = useForwardSwipe({
    enabled: !isWide && next === 'kept',
    onForward: (come) => {
      swipe.reset();
      sheet.current?.comeIn(come);
    },
  });
  const { in: come } = swipe;
  useEffect(
    () => come.on('change', (by) => sheet.current?.drawIn(by)),
    [come, sheet],
  );
  return null;
}
