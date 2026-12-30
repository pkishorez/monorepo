import type { Score } from '../film/index.ts';

export interface Track {
  readonly at: number;
  readonly gain: number;
  readonly sound: AudioBuffer;
}

export const loadTracks = (
  { lines, sounds }: Score,
  context: BaseAudioContext,
): Promise<readonly Track[]> =>
  Promise.all(
    [
      ...lines.flatMap(({ file, start }) =>
        file ? [{ url: file, at: start, gain: 1 }] : [],
      ),
      ...sounds,
    ].map(async ({ url, at, gain }) => {
      const answer = await fetch(url);
      if (!answer.ok) throw new Error(`${url} answered ${answer.status}`);
      const sound = await context.decodeAudioData(await answer.arrayBuffer());
      return { at, gain, sound };
    }),
  );

export const startTracks = (
  tracks: readonly Track[],
  context: BaseAudioContext,
  from: number,
) => {
  const nodes = tracks
    .filter(({ at, sound }) => at + sound.duration > from)
    .map(({ at, gain, sound }) => {
      const source = context.createBufferSource();
      const volume = context.createGain();
      source.buffer = sound;
      volume.gain.value = gain;
      source.connect(volume).connect(context.destination);
      source.start(
        context.currentTime + Math.max(0, at - from),
        Math.max(0, from - at),
      );
      return source;
    });
  return () => {
    for (const node of nodes) node.stop();
  };
};
