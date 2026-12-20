const partsOf = (version: string): readonly [number, number] | null => {
  const match = /^(\d+)\.(\d+)\./.exec(version);
  return match === null ? null : [Number(match[1]), Number(match[2])];
};

export const pluginsFit = (
  carried: Readonly<Record<string, string>>,
  needed: Readonly<Record<string, string>>,
): boolean =>
  Object.entries(needed).every(([name, version]) => {
    const has = carried[name];
    if (has === undefined) return true;
    const app = partsOf(has);
    const site = partsOf(version);
    if (app === null || site === null) return has === version;
    return app[0] === site[0] && app[1] >= site[1];
  });
