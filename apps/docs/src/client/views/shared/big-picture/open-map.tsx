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
    const here = list?.querySelector('[aria-current]');
    if (!isOpen || !list || !here) return;
    const away =
      here.getBoundingClientRect().top - list.getBoundingClientRect().top;
    list.scrollTop += away - list.clientHeight / 2;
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
        className="size-full overflow-y-auto overscroll-contain px-3 md:px-6 py-4 [scrollbar-width:none] mask-[linear-gradient(transparent,#000_1rem,#000_calc(100%-1.75rem),transparent)]"
      >
        <div
          className={`max-w-96 transition-transform ease-out motion-reduce:transition-none ${isOpen ? 'duration-400' : '-translate-y-2 duration-200'}`}
        >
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
