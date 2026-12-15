import {
  Children,
  isValidElement,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactElement,
  type ReactNode,
} from 'react';
import { GestureZone } from '@kestack/use-gesture';
import {
  motion,
  motionValue,
  useMotionValue,
  type MotionValue,
} from 'motion/react';

import { Layer, asideOf } from './layer.js';
import { useWide } from './media.js';

interface LevelProps {
  readonly swipes: boolean;
  readonly onBack: () => void;
  readonly children: ReactNode;
}

export function Level({ children }: LevelProps) {
  return children;
}

type Page = ReactElement<LevelProps>;

const isPage = (child: ReactNode): child is Page => isValidElement(child);

const has = (pages: ReadonlyArray<Page>, { key }: Page) =>
  pages.some((page) => page.key === key);

const useLeaving = (pages: ReadonlyArray<Page>) => {
  const before = useRef(pages);
  const [leaving, setLeaving] = useState<ReadonlyArray<Page>>([]);
  const top = before.current.at(-1);
  const dropped =
    top !== undefined && !has(pages, top) && !has(leaving, top) ? [top] : [];
  const still = leaving.filter((page) => !has(pages, page));
  if (dropped.length > 0 || still.length < leaving.length)
    setLeaving([...dropped, ...still]);
  useLayoutEffect(() => {
    before.current = pages;
  });
  const left = (page: Page) =>
    setLeaving((all) => all.filter(({ key }) => key !== page.key));
  return { leaving, left };
};

const useGone = (shown: ReadonlyArray<Page>) => {
  const gone = useRef(new Map<string | null, MotionValue<number>>());
  useLayoutEffect(() => {
    for (const key of gone.current.keys())
      if (!shown.some((page) => page.key === key)) gone.current.delete(key);
  });
  return (page: Page) => {
    const known = gone.current.get(page.key);
    if (known !== undefined) return known;
    const made = motionValue(1);
    gone.current.set(page.key, made);
    return made;
  };
};

export function Stack({
  first,
  children,
}: {
  readonly first: ReactNode;
  readonly children?: ReactNode;
}) {
  const wide = useWide();
  const nothing = useMotionValue(1);
  const settled = useRef(false);
  useEffect(() => {
    settled.current = true;
  }, []);
  const pages = Children.toArray(children).filter(isPage);
  const { leaving, left } = useLeaving(pages);
  const shown = [...pages, ...leaving];
  const goneOf = useGone(shown);
  const goneAt = (index: number) => {
    const page = shown[index];
    return page === undefined ? nothing : goneOf(page);
  };
  const lowest = goneAt(0);
  const aside = useMotionValue('0%');
  useLayoutEffect(() => {
    const follow = () => aside.set(asideOf(lowest, wide));
    follow();
    return lowest.on('change', follow);
  }, [lowest, aside, wide]);

  return (
    <div className="relative h-full min-h-0 overflow-hidden">
      <GestureZone className="h-full">
        <motion.div
          inert={pages.length > 0}
          style={{ x: aside }}
          className="isolate h-full"
        >
          {first}
        </motion.div>
      </GestureZone>
      {shown.map((page, index) => (
        <GestureZone
          key={page.key}
          className={`absolute inset-0 isolate ${leaving.includes(page) ? 'pointer-events-none' : ''}`}
        >
          <Layer
            arrives={settled.current}
            covered={index < pages.length - 1}
            leaving={leaving.includes(page)}
            swipes={page.props.swipes}
            gone={goneAt(index)}
            above={goneAt(index + 1)}
            onBack={page.props.onBack}
            onLeft={() => left(page)}
          >
            {page}
          </Layer>
        </GestureZone>
      ))}
    </div>
  );
}
