export const makeAnimationStep = () => {
  const held = new WeakSet<Animation>();
  return (millis: number) => {
    for (const animation of document.getAnimations()) {
      if (!(animation.timeline instanceof DocumentTimeline)) continue;
      if (!held.has(animation)) {
        if (animation.playState !== 'running') continue;
        held.add(animation);
        animation.pause();
        animation.currentTime = 0;
        continue;
      }
      if (animation.playState !== 'paused') continue;
      const end = Number(animation.effect?.getComputedTiming().endTime ?? 0);
      const next =
        Number(animation.currentTime ?? 0) + millis * animation.playbackRate;
      if (next >= end) animation.finish();
      else animation.currentTime = next;
    }
  };
};
