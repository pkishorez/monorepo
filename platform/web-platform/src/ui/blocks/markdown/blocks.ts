const FENCE = /^ {0,3}(`{3,}|~{3,})/;

const REACHES_ACROSS_BLOCKS =
  /^ {0,3}(\[[^\]\n]+\]:|<(!--|(pre|script|style|textarea)\b))/im;

const LIST_ITEM = /^([-*+]|\d{1,9}[.)])(\s|$)/;

const RUN_ON_ITEM = /^([-*+]|\d{1,3}[.)]) +\S/;

const closesFence = (fence: string, opens: string | undefined, line: string) =>
  opens !== undefined &&
  opens[0] === fence[0] &&
  opens.length >= fence.length &&
  line.trim() === opens;

const startsBlock = (line: string) =>
  /^\S/.test(line) && !LIST_ITEM.test(line) && !line.startsWith('|');

export const blocksOf = (text: string): ReadonlyArray<string> => {
  if (REACHES_ACROSS_BLOCKS.test(text)) return [text];
  const lines = text.split('\n');
  const blocks: string[] = [];
  let start = 0;
  let fence: string | null = null;
  let blank = false;
  for (let at = 0; at < lines.length; at++) {
    const line = lines[at]!;
    const opens = FENCE.exec(line)?.[1];
    if (fence !== null) {
      if (closesFence(fence, opens, line)) fence = null;
      continue;
    }
    if (line.trim() === '') {
      blank = true;
      continue;
    }
    if (blank && at > start && startsBlock(line)) {
      blocks.push(lines.slice(start, at).join('\n'));
      start = at;
    }
    blank = false;
    if (opens !== undefined) fence = opens;
  }
  blocks.push(lines.slice(start).join('\n'));
  return blocks;
};

export const listsApart = (text: string): string => {
  if (!text.includes('\n')) return text;
  const out: string[] = [];
  let fence: string | null = null;
  let starts = true;
  let prose = false;
  for (const line of text.split('\n')) {
    out.push(line);
    const opens = FENCE.exec(line)?.[1];
    if (fence !== null) {
      if (
        opens !== undefined &&
        opens[0] === fence[0] &&
        opens.length >= fence.length &&
        line.trim() === opens
      ) {
        fence = null;
        starts = true;
      }
      continue;
    }
    if (opens !== undefined) {
      fence = opens;
      prose = false;
    } else if (line.trim() === '') {
      starts = true;
      prose = false;
      continue;
    } else if (RUN_ON_ITEM.test(line)) {
      if (prose) out.splice(-1, 0, '');
      prose = false;
    } else if (starts) {
      prose = /^[^\s#>|<]/.test(line);
    }
    starts = false;
  }
  return out.join('\n');
};
