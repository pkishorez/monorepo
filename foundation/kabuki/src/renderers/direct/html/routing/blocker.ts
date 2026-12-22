import {
  askBeforeClose,
  register,
} from '../../../../shared/routing/router/index.ts';
import type { Blocker, Move } from '../../../../shared/routing/router/index.ts';
import { Region } from '../view/index.ts';
import type { Content, Html } from '../view/index.ts';

type When = boolean | ((to: { url: string; kind: Move['kind'] }) => boolean);
export const blocker = <S>(
  _: Html<S>,
  when: (self: S) => When,
  draw: (blocker: Blocker) => Content<S>,
) =>
  new Region((owner, end) => {
    const slot = owner.slot(end);
    let current: Blocker = { state: 'idle' };
    let stop: (() => void) | undefined;
    const test = () => when(owner.self as S);
    const unregister = owner.live
      ? register({
          when: test,
          show(next) {
            current = next;
            owner.refresh();
          },
        })
      : undefined;
    return {
      update() {
        if (owner.live && test() === true) stop ??= askBeforeClose();
        else {
          stop?.();
          stop = undefined;
        }
        slot.show(draw(current));
      },
      leave() {
        unregister?.();
        stop?.();
        slot.leave();
      },
    };
  });
