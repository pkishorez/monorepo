import {
  createContext,
  type ReactNode,
  type RefObject,
  useContext,
  useMemo,
  useRef,
  useState,
} from 'react';
import { motion, type MotionValue } from 'motion/react';
import { useNight } from './use-night.ts';

interface Room {
  readonly night: MotionValue<number>;
  readonly voice: RefObject<HTMLAudioElement | null>;
  readonly isMuted: boolean;
  readonly setIsMuted: (isMuted: boolean) => void;
}

const RoomContext = createContext<Room | null>(null);

export const useRoom = () => {
  const room = useContext(RoomContext);
  if (!room) throw new Error('A film needs a StoryRoom around it.');
  return room;
};

export function StoryRoom({ children }: { readonly children: ReactNode }) {
  const { night, style } = useNight();
  const voice = useRef<HTMLAudioElement>(null);
  const [isMuted, setIsMuted] = useState(false);
  const room = useMemo(
    () => ({ night, voice, isMuted, setIsMuted }),
    [night, isMuted],
  );
  return (
    <motion.div style={style} className="calm bg-background text-foreground">
      <RoomContext value={room}>{children}</RoomContext>
      <audio ref={voice} muted={isMuted} preload="auto" />
    </motion.div>
  );
}
