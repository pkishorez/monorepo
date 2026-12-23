const PROGRESS = /^progress (\d+) (\d+)/;
const PARTS = /^parts (\[.*\])$/;

const partsIn = (json: string): number => {
  try {
    const parts: unknown = JSON.parse(json);
    return Array.isArray(parts) ? Math.max(1, parts.length) : 1;
  } catch {
    return 1;
  }
};

export const progressReader = () => {
  let parts = 1;
  let part = 0;
  let before = 0;
  return (line: string): number | null => {
    const counted = PARTS.exec(line)?.[1];
    if (counted !== undefined) {
      parts = partsIn(counted);
      return null;
    }
    const found = PROGRESS.exec(line);
    if (found === null) return null;
    const done = Number(found[1]);
    const total = Number(found[2]);
    if (total <= 0) return null;
    if (done < before) part += 1;
    before = done;
    return Math.min(
      1,
      (part + Math.min(done / total, 1)) / Math.max(parts, part + 1),
    );
  };
};

export const whyIn = (errors: ReadonlyArray<string>, code: number) => {
  const said = errors.map((line) => line.trim()).filter((line) => line !== '');
  const error = said.findLast((line) => line.startsWith('ERROR:'));
  return (
    error?.replace(/^ERROR:\s*(\[[^\]]+\]\s*)?([\w-]{11}:\s*)?/, '') ??
    said.at(-1) ??
    `yt-dlp stopped (${code})`
  );
};
