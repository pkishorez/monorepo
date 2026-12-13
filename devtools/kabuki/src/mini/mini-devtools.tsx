import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import type { ReactElement } from 'react';
import { Story } from '@kestack/kabuki/fake';
import type { FakeWorld } from '@kestack/kabuki/fake';
import type { AppRuntime } from '@kestack/kabuki/react/types';
import type { AnyActor } from '@kestack/kabuki/types';
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogTrigger,
} from '@kestack/web-platform/ui/components/dialog';
import {
  Popover,
  PopoverContent,
  PopoverTitle,
  PopoverTrigger,
} from '@kestack/web-platform/ui/components/popover';
import { type Check, checked, played } from './checks.ts';
import { Openings, StoryScreen } from './screens.tsx';
import { type Screen, Stack } from './stack.tsx';
import { belowOf, pathOf } from './words.ts';

export interface MiniDevtoolsProps {
  readonly app: AppRuntime;
  readonly actor: AnyActor;
  readonly world: FakeWorld;
  readonly trigger: ReactElement;
  readonly startOpen?: boolean;
  readonly storageKey: string;
  readonly onTurnOff: () => void;
}

const PHONE = '(max-width: 640px) and (pointer: coarse)';

const watchPhone = (changed: () => void) => {
  const query = globalThis.matchMedia(PHONE);
  query.addEventListener('change', changed);
  return () => query.removeEventListener('change', changed);
};

const onPhone = () => globalThis.matchMedia(PHONE).matches;

const kept = (key: string): string | null => {
  try {
    return globalThis.sessionStorage?.getItem(key) ?? null;
  } catch {
    return null;
  }
};

const keep = (key: string, value: string) => {
  try {
    globalThis.sessionStorage?.setItem(key, value);
  } catch {}
};

export function MiniDevtools({
  app,
  actor,
  world,
  trigger,
  startOpen = false,
  storageKey,
  onTurnOff,
}: MiniDevtoolsProps) {
  const phone = useSyncExternalStore(watchPhone, onPhone, () => false);
  const all = useMemo(() => Story.details(world.stories), [world]);
  const known = useMemo(() => new Set(all.map((each) => each.id)), [all]);
  const [open, setOpen] = useState(startOpen);
  const [checks, setChecks] = useState<Readonly<Record<string, Check>>>({});
  const [checking, setChecking] = useState(false);
  const [path, setPath] = useState<ReadonlyArray<string>>(() => {
    const current = kept(storageKey);
    return current !== null && known.has(current)
      ? pathOf(all, current).map((each) => each.id)
      : [];
  });
  const backRef = useRef(() => {});
  const replayed = useRef(false);

  const note = useCallback(
    (id: string, check: Check) =>
      setChecks((before) => ({ ...before, [id]: check })),
    [],
  );

  const play = useCallback(
    (id: string) => {
      keep(storageKey, id);
      note(id, { _tag: 'Running' });
      void played(app, world, id).then((check) => note(id, check));
    },
    [app, world, storageKey, note],
  );

  useEffect(() => {
    if (replayed.current) return;
    replayed.current = true;
    const current = kept(storageKey);
    if (current !== null && known.has(current)) play(current);
  }, [storageKey, known, play]);

  const checkAll = useCallback(
    async (ids: ReadonlyArray<string>) => {
      setChecking(true);
      for (const id of ids) {
        note(id, { _tag: 'Running' });
        note(id, await checked(actor, world, id));
      }
      setChecking(false);
    },
    [actor, world, note],
  );

  const pick = (id: string) => setPath((before) => [...before, id]);
  const popped = () => setPath((before) => before.slice(0, -1));
  const openStory = (id: string) => {
    setOpen(false);
    play(id);
  };

  const screens: ReadonlyArray<Screen> = [
    {
      key: 'openings',
      node: (
        <Openings
          openings={all.filter((each) => each.parent === null)}
          checks={checks}
          total={all.length}
          checking={checking}
          onPick={pick}
          onCheckAll={() => void checkAll(all.map((each) => each.id))}
          onTurnOff={onTurnOff}
        />
      ),
    },
    ...path.flatMap((id) => {
      const story = all.find((each) => each.id === id);
      if (story === undefined) return [];
      const below = belowOf(all, id);
      return [
        {
          key: id,
          node: (
            <StoryScreen
              story={story}
              path={pathOf(all, id)}
              next={all.filter((each) => each.parent === id)}
              below={below.length}
              checks={checks}
              checking={checking}
              onBack={() => backRef.current()}
              onPick={pick}
              onOpen={() => openStory(id)}
              onCheck={() => void checkAll([id])}
              onCheckAll={() => void checkAll(below.map((each) => each.id))}
            />
          ),
        },
      ];
    }),
  ];

  const body = <Stack screens={screens} backRef={backRef} onBack={popped} />;

  if (phone)
    return (
      <Dialog phone="drawer" open={open} onOpenChange={setOpen}>
        <DialogTrigger render={trigger} />
        <DialogContent className="p-0">
          <DialogTitle className="sr-only">Stories</DialogTitle>
          <div className="flex h-[min(36rem,82dvh)] flex-col">{body}</div>
        </DialogContent>
      </Dialog>
    );
  return (
    <Popover modal="trap-focus" open={open} onOpenChange={setOpen}>
      <PopoverTrigger render={trigger} />
      <PopoverContent
        side="bottom"
        align="start"
        className="flex h-[min(34rem,var(--available-height))] w-96 flex-col overflow-hidden p-0"
      >
        <PopoverTitle className="sr-only">Stories</PopoverTitle>
        {body}
      </PopoverContent>
    </Popover>
  );
}
