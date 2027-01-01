import { useLayoutEffect, useRef } from 'react';
import { TopicList, useRoom } from './player/index.ts';

export function OpenMap({
  id,
  isOpen,
  onClose,
}: {
  readonly id: string;
  readonly isOpen: boolean;
  readonly onClose: () => void;
}) {
  const { player } = useRoom();
  const scroller = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const list = scroller.current;
    const here = list?.querySelector<HTMLElement>('[aria-current]');
    if (!isOpen || !list || !here) return;
    list.scrollTop = here.offsetTop - list.clientHeight / 2;
  }, [isOpen]);
  return (
    <div
      id={id}
      role="region"
      aria-label="Map of topics"
      inert={!isOpen}
      onClick={(event) => {
        if (!(event.target instanceof Element)) return;
        if (!event.target.closest('button')) onClose();
      }}
      className={`absolute inset-0 transition-[opacity,visibility] ease-out ${isOpen ? 'duration-300' : 'invisible opacity-0 duration-200'}`}
    >
      <div
        ref={scroller}
        className={`relative flex size-full origin-[max(1.75rem,50%-13rem)_100%] flex-col overflow-y-auto overscroll-contain px-4 md:px-8 pt-4 pb-3 transition-transform ease-[cubic-bezier(0.22,1,0.36,1)] [scrollbar-width:none] mask-[linear-gradient(transparent,#000_1rem,#000_calc(100%-0.75rem),transparent)] motion-reduce:transition-none ${isOpen ? 'duration-450' : 'scale-75 duration-250'}`}
      >
        <div className="mx-auto mt-auto w-full max-w-md px-2">
          <TopicList
            onPick={(topic) => {
              onClose();
              player.startAt(topic);
            }}
          />
        </div>
      </div>
    </div>
  );
}
