import { useContext, useEffect, useRef } from 'react';
import type { ComponentProps } from 'react';
import { IsCovered } from './opened.ts';

const pauseIn = (video: HTMLVideoElement | null) => {
  if (video !== null && video !== document.pictureInPictureElement)
    video.pause();
};

export function InPlaceVideo(props: Omit<ComponentProps<'video'>, 'ref'>) {
  const video = useRef<HTMLVideoElement>(null);
  const isCovered = useContext(IsCovered);
  useEffect(() => {
    if (isCovered) pauseIn(video.current);
  }, [isCovered]);
  useEffect(() => {
    if (video.current === null || typeof IntersectionObserver === 'undefined')
      return;
    const watch = new IntersectionObserver((entries) => {
      if (entries.at(-1)?.isIntersecting === false) pauseIn(video.current);
    });
    watch.observe(video.current);
    return () => watch.disconnect();
  }, []);
  return (
    <video ref={video} controls playsInline preload="metadata" {...props} />
  );
}
