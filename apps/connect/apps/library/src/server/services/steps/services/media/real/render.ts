export const frames = (
  kept: ReadonlyArray<{ readonly start: number; readonly end: number }>,
  fps: number,
  origin: number,
): Array<[number, number]> =>
  kept.map((range) => [
    Math.round((range.start - origin) * fps),
    Math.round((range.end - origin) * fps),
  ]);

export const batches = <A>(
  all: ReadonlyArray<A>,
  most: number,
): Array<Array<A>> => {
  const found: Array<Array<A>> = [];
  for (let i = 0; i < all.length; i += most) found.push(all.slice(i, i + most));
  return found;
};

export const crossfader = (
  kept: ReadonlyArray<readonly [number, number]>,
  channels: number,
  half: number,
) => {
  const ranges = kept.map(([start, end], index) => {
    const before = kept[index - 1];
    const after = kept[index + 1];
    const room = (a: readonly [number, number] | undefined) =>
      a === undefined ? 0 : Math.max(0, Math.floor((a[1] - a[0]) / 2));
    const own = Math.floor((end - start) / 2);
    const fadeIn =
      before === undefined ? 0 : Math.min(half, own, room(before), start);
    const fadeOut = after === undefined ? 0 : Math.min(half, own, room(after));
    return { start, end, fadeIn, fadeOut, at: 0 };
  });
  let total = 0;
  for (const range of ranges) {
    range.at = total;
    total += range.end - range.start;
  }
  for (let i = 1; i < ranges.length; i++) {
    const shared = Math.min(ranges[i - 1]!.fadeOut, ranges[i]!.fadeIn);
    ranges[i - 1]!.fadeOut = shared;
    ranges[i]!.fadeIn = shared;
  }
  const size = 1 << 17;
  const ring = new Float32Array(size * channels);
  let flushed = 0;
  let position = 0;
  let first = 0;
  const gainOf = (range: (typeof ranges)[number], source: number) => {
    let gain = 1;
    if (range.fadeIn > 0 && source < range.start + range.fadeIn) {
      const t =
        (source - (range.start - range.fadeIn) + 0.5) / (2 * range.fadeIn);
      gain *= Math.sin((Math.PI / 2) * Math.min(1, Math.max(0, t)));
    }
    if (range.fadeOut > 0 && source >= range.end - range.fadeOut) {
      const t =
        (source - (range.end - range.fadeOut) + 0.5) / (2 * range.fadeOut);
      gain *= Math.cos((Math.PI / 2) * Math.min(1, Math.max(0, t)));
    }
    return gain;
  };
  const ready = () => {
    let until = total;
    for (const range of ranges.slice(first, first + 2)) {
      const from = range.start - range.fadeIn;
      until = Math.min(
        until,
        range.at - range.fadeIn + Math.max(0, position - from),
      );
    }
    return Math.max(flushed, Math.min(total, until));
  };
  const take = (until: number) => {
    const out = new Float32Array((until - flushed) * channels);
    for (let frame = flushed; frame < until; frame++) {
      const slot = (frame % size) * channels;
      for (let channel = 0; channel < channels; channel++) {
        out[(frame - flushed) * channels + channel] = ring[slot + channel]!;
        ring[slot + channel] = 0;
      }
    }
    flushed = until;
    return out;
  };
  return {
    total,
    push: (chunk: Float32Array): Float32Array => {
      const frames = Math.floor(chunk.length / channels);
      for (let frame = 0; frame < frames; frame++) {
        const source = position + frame;
        while (
          first < ranges.length &&
          source >= ranges[first]!.end + ranges[first]!.fadeOut
        )
          first++;
        for (let i = first; i < ranges.length; i++) {
          const range = ranges[i]!;
          if (source < range.start - range.fadeIn) break;
          if (source >= range.end + range.fadeOut) continue;
          const out = range.at + (source - range.start);
          if (out < flushed || out >= total) continue;
          const gain = gainOf(range, source);
          const slot = (out % size) * channels;
          for (let channel = 0; channel < channels; channel++)
            ring[slot + channel] =
              ring[slot + channel]! + chunk[frame * channels + channel]! * gain;
        }
      }
      position += frames;
      return take(ready());
    },
    end: (): Float32Array => {
      position = Number.MAX_SAFE_INTEGER;
      first = ranges.length;
      return take(total);
    },
  };
};
