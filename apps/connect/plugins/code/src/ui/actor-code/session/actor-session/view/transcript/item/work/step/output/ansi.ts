export type Style = {
  readonly fg: string | null;
  readonly bg: string | null;
  readonly bold: boolean;
  readonly dim: boolean;
  readonly italic: boolean;
  readonly underline: boolean;
};

export type Span = { readonly text: string; readonly style: Style };

export type Line = ReadonlyArray<Span>;

const PLAIN: Style = {
  fg: null,
  bg: null,
  bold: false,
  dim: false,
  italic: false,
  underline: false,
};

const SIXTEEN = [
  'light-dark(#24292f,#8b949e)',
  'light-dark(#cf222e,#ff7b72)',
  'light-dark(#116329,#3fb950)',
  'light-dark(#4d2d00,#d29922)',
  'light-dark(#0969da,#58a6ff)',
  'light-dark(#8250df,#bc8cff)',
  'light-dark(#1b7c83,#39c5cf)',
  'light-dark(#6e7781,#b1bac4)',
  'light-dark(#57606a,#6e7681)',
  'light-dark(#a40e26,#ffa198)',
  'light-dark(#1a7f37,#56d364)',
  'light-dark(#633c01,#e3b341)',
  'light-dark(#218bff,#79c0ff)',
  'light-dark(#a475f9,#d2a8ff)',
  'light-dark(#3192aa,#56d4dd)',
  'light-dark(#8c959f,#f0f6fc)',
];

const indexed = (n: number): string => {
  if (n < 16) return SIXTEEN[n]!;
  if (n >= 232) {
    const grey = 8 + (n - 232) * 10;
    return `rgb(${grey} ${grey} ${grey})`;
  }
  const cube = n - 16;
  const level = (v: number) => (v === 0 ? 0 : 55 + v * 40);
  return `rgb(${level(Math.floor(cube / 36))} ${level(Math.floor(cube / 6) % 6)} ${level(cube % 6)})`;
};

const byte = (value: number | undefined) =>
  Math.max(0, Math.min(255, value ?? 0));

const styled = (style: Style, params: string): Style => {
  const codes = params
    .replaceAll(':', ';')
    .split(';')
    .map((each) => (each === '' ? 0 : Number(each)));
  let next = style;
  for (let at = 0; at < codes.length; at++) {
    const code = codes[at]!;
    if (code === 0) next = PLAIN;
    else if (code === 1) next = { ...next, bold: true };
    else if (code === 2) next = { ...next, dim: true };
    else if (code === 3) next = { ...next, italic: true };
    else if (code === 4) next = { ...next, underline: true };
    else if (code === 22) next = { ...next, bold: false, dim: false };
    else if (code === 23) next = { ...next, italic: false };
    else if (code === 24) next = { ...next, underline: false };
    else if (code >= 30 && code <= 37)
      next = { ...next, fg: indexed(code - 30) };
    else if (code >= 90 && code <= 97)
      next = { ...next, fg: indexed(code - 90 + 8) };
    else if (code >= 40 && code <= 47)
      next = { ...next, bg: indexed(code - 40) };
    else if (code >= 100 && code <= 107)
      next = { ...next, bg: indexed(code - 100 + 8) };
    else if (code === 39) next = { ...next, fg: null };
    else if (code === 49) next = { ...next, bg: null };
    else if (code === 38 || code === 48) {
      const key = code === 38 ? 'fg' : 'bg';
      if (codes[at + 1] === 5) {
        next = { ...next, [key]: indexed(byte(codes[at + 2])) };
        at += 2;
      } else if (codes[at + 1] === 2) {
        const [r, g, b] = [codes[at + 2], codes[at + 3], codes[at + 4]].map(
          byte,
        );
        next = { ...next, [key]: `rgb(${r} ${g} ${b})` };
        at += 4;
      }
    }
  }
  return next;
};

const endOf = (
  text: string,
  from: number,
  final: (code: number) => boolean,
) => {
  for (let at = from; at < text.length; at++)
    if (final(text.charCodeAt(at))) return at;
  return text.length - 1;
};

export const hasAnsi = (text: string) => text.includes('\u001b[');

export const linesOf = (text: string): ReadonlyArray<Line> => {
  const lines: Array<Line> = [];
  let line: Array<Span> = [];
  let style = PLAIN;
  let run = '';
  const flush = () => {
    if (run === '') return;
    const before = line.at(-1);
    if (before !== undefined && before.style === style)
      line[line.length - 1] = { text: before.text + run, style };
    else line.push({ text: run, style });
    run = '';
  };
  let at = 0;
  while (at < text.length) {
    const char = text[at]!;
    if (char === '\n') {
      flush();
      lines.push(line);
      line = [];
      at += 1;
    } else if (char === '\r') {
      flush();
      if (text[at + 1] !== '\n') line = [];
      at += 1;
    } else if (char === '\u001b') {
      const kind = text[at + 1];
      if (kind === '[') {
        const end = endOf(text, at + 2, (code) => code >= 0x40 && code <= 0x7e);
        if (text[end] === 'm') {
          flush();
          style = styled(style, text.slice(at + 2, end));
        }
        at = end + 1;
      } else if (kind === ']') {
        const bell = text.indexOf('\u0007', at + 2);
        at = bell === -1 ? text.length : bell + 1;
      } else at += kind !== undefined && '()*+'.includes(kind) ? 3 : 2;
    } else if (char < ' ' && char !== '\t') at += 1;
    else {
      run += char;
      at += 1;
    }
  }
  flush();
  if (line.length > 0) lines.push(line);
  return lines;
};
