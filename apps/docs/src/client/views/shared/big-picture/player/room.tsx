import {
  createContext,
  type ReactNode,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useSyncExternalStore,
} from 'react';
import { type Placed, placeTopics, type Topic } from '../story/index.ts';
import { createPlayer, type Player, type Telling } from './player.ts';
import type { Voice } from './voice.ts';

export interface BigPictureParts {
  readonly topics: Topic;
  readonly end: string;
  readonly voice: Voice;
}

interface Room {
  readonly root: Placed;
  readonly player: Player;
}

const RoomContext = createContext<Room | undefined>(undefined);

export const useRoom = (): Room => {
  const room = useContext(RoomContext);
  if (!room) throw new Error('A big picture needs a BigPictureRoom around it.');
  return room;
};

export const useTelling = (): Telling => {
  const { player } = useRoom();
  return useSyncExternalStore(player.hear, player.now, player.now);
};

export function BigPictureRoom({
  picture: { topics, end, voice },
  children,
}: {
  readonly picture: BigPictureParts;
  readonly children: ReactNode;
}) {
  const audio = useRef<HTMLAudioElement>(null);
  const room = useMemo(() => {
    const root = placeTopics(topics);
    return { root, player: createPlayer(root, end, voice) };
  }, [topics, end, voice]);
  useEffect(() => {
    room.player.speakWith(audio.current);
    return () => room.player.speakWith(null);
  }, [room]);
  return (
    <RoomContext value={room}>
      {children}
      <audio ref={audio} preload="auto" />
    </RoomContext>
  );
}
