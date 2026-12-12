export const makeTime = (nanos: () => bigint, from: number) => {
  let origin = nanos();
  let base = from;
  let stoppedAt: number | undefined = from;
  const now = () => stoppedAt ?? base + Number(nanos() - origin) / 1_000_000;
  return {
    now,
    stop: () => {
      stoppedAt ??= now();
    },
    start: () => {
      base = now();
      origin = nanos();
      stoppedAt = undefined;
    },
    set: (at: number) => {
      if (stoppedAt !== undefined) stoppedAt = at;
      else {
        base = at;
        origin = nanos();
      }
    },
  };
};
