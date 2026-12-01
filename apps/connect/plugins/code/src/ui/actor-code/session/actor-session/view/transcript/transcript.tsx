import { useEffect, useMemo, useRef } from 'react';
import type { Message } from '@kestack/ai-toolkit/projection';
import { Transcript } from '@kestack/web-platform/ui/blocks/chat';
import { type Item, itemsOf } from '../../logic/shared/index.ts';
import { type Drawn, DrawnContext } from './drawn.ts';
import { ItemView } from './item/item.tsx';

const keyOf = (item: Item) => item.key;

const draw = (item: Item) => <ItemView item={item} />;

const useItems = (
  messages: ReadonlyArray<Message>,
  whole: Readonly<Record<string, Message>>,
) => {
  const before = useRef<ReadonlyArray<Item>>([]);
  return useMemo(() => {
    const made = itemsOf(messages, whole, before.current);
    before.current = made;
    return made;
  }, [messages, whole]);
};

const useOlder = (paging: boolean, ask: () => void) => {
  const waiting = useRef<{ resolve: () => void; seen: boolean } | null>(null);
  useEffect(() => {
    const now = waiting.current;
    if (now === null) return;
    if (paging) now.seen = true;
    else if (now.seen) {
      waiting.current = null;
      now.resolve();
    }
  });
  return () =>
    new Promise<void>((resolve) => {
      waiting.current?.resolve();
      waiting.current = { resolve, seen: false };
      ask();
    });
};

export type SessionTranscriptProps = Omit<Drawn, 'item'> & {
  readonly sessionKey: string;
  readonly messages: ReadonlyArray<Message>;
  readonly whole: Readonly<Record<string, Message>>;
  readonly hasOlder: boolean;
  readonly paging: boolean;
  readonly pinned: string | null;
};

export function SessionTranscript({
  sessionKey,
  messages,
  whole,
  hasOlder,
  paging,
  pinned,
  send,
  running,
  folder,
  harness,
  forks,
  forking,
  reading,
}: SessionTranscriptProps) {
  const items = useItems(messages, whole);
  const drawn = useMemo<Drawn>(
    () => ({
      send,
      running,
      folder,
      harness,
      forks,
      forking,
      reading,
      item: draw,
    }),
    [send, running, folder, harness, forks, forking, reading],
  );
  const older = useOlder(paging, () => send({ _tag: 'OlderAsked' }));
  return (
    <DrawnContext.Provider value={drawn}>
      <Transcript
        key={sessionKey}
        items={items}
        keyOf={keyOf}
        hasOlder={hasOlder}
        onOlder={older}
        pinned={pinned}
        label="Transcript"
      >
        {draw}
      </Transcript>
    </DrawnContext.Provider>
  );
}
