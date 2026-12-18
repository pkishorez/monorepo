export const longestDoc = 10;

export const docFault = (value: string): string | undefined => {
  const lines = value.split('\n');
  if (lines.length > longestDoc)
    return `It has ${lines.length} lines, and may have ${longestDoc} at most, its delimiters counted.`;
  const text = lines
    .map((line, i) => (i === 0 ? line.slice(1) : line.replace(/^\s*\*/, '')))
    .map((line) => line.trim());

  const first: string[] = [];
  let begun = false;
  let ended = false;
  let fenced = false;
  for (const line of text) {
    const fence = line.startsWith('```');
    if (fence) fenced = !fenced;
    if (!fence && !fenced) {
      const tag = /^@([a-z]\w*)/i.exec(line)?.[1] ?? inlineTag(line);
      if (tag !== undefined && !allowedTags.includes(tag))
        return `It uses @${tag}, and only @example and @deprecated are allowed.`;
    }
    if (line === '' ? begun : line.startsWith('@') || fence) ended = true;
    if (ended || line === '') continue;
    begun = true;
    first.push(line);
  }
  return isOneSentence(first.join(' '))
    ? undefined
    : 'It starts with one sentence, ending in a full stop. Anything more goes in a paragraph of its own.';
};

const allowedTags: readonly string[] = ['example', 'deprecated'];

const inlineTag = (line: string): string | undefined =>
  /\{@([a-z]\w*)/i.exec(line.replace(codeSpan, ''))?.[1];

const codeSpan = /`[^`]*`/g;

const isOneSentence = (paragraph: string): boolean => {
  const plain = paragraph
    .replace(codeSpan, 'code')
    .replace(/\b(e\.g|i\.e|etc|vs|cf)\.(?=[\s,])/gi, '$1');
  return /[^.\s]\.["')\]]*$/.test(plain) && !/[.!?]["')\]]*\s/.test(plain);
};
