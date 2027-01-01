import { useMotionValue } from 'motion/react';
import { useCallback, useEffect, useRef, useState } from 'react';

export function usePlayback({
  id,
  url,
  duration,
  load,
}: {
  id: string | null;
  url: string | null;
  duration: number;
  load: (id: string) => void;
}) {
  const time = useMotionValue(0);
  const player = useRef<HTMLAudioElement>(null);
  const pending = useRef<{ at: number; play: boolean } | null>(null);
  const [playing, setPlaying] = useState(false);
  const [replaying, setReplaying] = useState(false);
  const [error, setError] = useState('');
  useEffect(
    () => () => {
      if (url) URL.revokeObjectURL(url);
    },
    [url],
  );
  useEffect(() => {
    time.jump(0);
    pending.current = null;
    setPlaying(false);
    setReplaying(false);
    setError('');
  }, [id, time]);
  useEffect(() => {
    if (!playing) return;
    let frame = requestAnimationFrame(function follow() {
      if (player.current) time.set(player.current.currentTime * 1000);
      frame = requestAnimationFrame(follow);
    });
    return () => cancelAnimationFrame(frame);
  }, [playing, time]);
  const start = useCallback((audio: HTMLAudioElement) => {
    setError('');
    void audio.play().catch(() => setError('Tap Play to start playback.'));
  }, []);
  const seek = useCallback(
    (at: number, play = true) => {
      if (!id) return;
      time.set(at);
      setReplaying(true);
      if (player.current) {
        player.current.currentTime = at / 1000;
        if (play) start(player.current);
        return;
      }
      pending.current = { at, play };
      if (url === '') load(id);
    },
    [id, url, load, start, time],
  );
  const pause = useCallback(() => player.current?.pause(), []);
  const toggle = useCallback(() => {
    if (playing) return pause();
    const end = (player.current?.duration ?? Infinity) * 1000;
    seek(time.get() >= end - 50 ? 0 : time.get());
  }, [playing, pause, seek, time]);
  return {
    time,
    playing,
    replaying,
    error: url === '' ? 'Could not load audio.' : error,
    seek,
    pause,
    toggle,
    audio: {
      ref: player,
      onLoadedMetadata: () => {
        const request = pending.current;
        pending.current = null;
        if (!request || !player.current) return;
        player.current.currentTime = request.at / 1000;
        if (request.play) start(player.current);
      },
      onPlay: () => setPlaying(true),
      onPause: () => setPlaying(false),
      onEnded: () => {
        time.set(duration);
        setReplaying(false);
      },
      onError: () => setError('Could not play this recording.'),
    },
  };
}
