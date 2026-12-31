import { cssColour } from './colours.ts';
import type { Fonts } from './film.ts';
import type { Face, Part } from './plan.ts';

const HIDDEN = 0.004;
const px = (value: number) => `${value.toFixed(2)}px`;

const ALIGNED = {
  start: (inset: number) => [px(inset), '0', '0'],
  center: () => ['50%', '-50%', '50%'],
  end: (inset: number) => [`calc(100% - ${px(inset)})`, '-100%', '100%'],
} as const;

const drawWords = ({ box }: Face, fonts: Fonts) => {
  const words = document.createElement('span');
  words.className = 'absolute top-1/2 leading-none whitespace-pre opacity-0';
  words.style.fontFamily = box.isMono || box.code ? fonts.mono : fonts.sans;
  words.style.fontWeight = `${box.weight ?? (box.code ? 500 : 560)}`;
  words.style.fontVariantLigatures = 'none';
  if ((box.size ?? 13) > 20) words.style.letterSpacing = '-0.025em';
  if (box.code)
    words.append(
      ...box.code.map(([text, tone]) => {
        const token = document.createElement('span');
        token.style.color = `var(--code-${tone})`;
        token.textContent = text;
        return token;
      }),
    );
  else words.textContent = box.text ?? '';
  return words;
};

const shadowCss = (depth: number, scale: number, night: number) => {
  if (depth <= 0.01) return '';
  const strength = 0.5 + night;
  const soft = (y: number, blur: number, alpha: number) =>
    `,0 ${px(y * depth * scale)} ${px(blur * depth * scale)} rgba(34,24,18,${(alpha * strength).toFixed(3)})`;
  return soft(1, 2, 0.07) + soft(6, 18, 0.13);
};

export const drawFilm = (
  host: HTMLElement,
  parts: readonly Part[],
  fonts: Fonts,
) => {
  const drawn = parts.map((part) => {
    const element = document.createElement('div');
    element.className =
      'absolute top-0 left-0 invisible contain-layout contain-style will-change-transform';
    element.style.zIndex = `${part.layer}`;
    const faces = part.faces.map((face) => ({
      face,
      words: drawWords(face, fonts),
      had: '',
    }));
    element.append(...faces.map(({ words }) => words));
    return { part, element, faces, had: new Map<string, string>() };
  });
  host.replaceChildren(...drawn.map(({ element }) => element));

  return (time: number, scale: number, night: number) => {
    for (const { part, element, faces, had } of drawn) {
      const put = (name: string, value: string) => {
        if (had.get(name) === value) return;
        had.set(name, value);
        element.style.setProperty(name, value);
      };
      const opacity = part.opacity.at(time);
      put('visibility', opacity > HIDDEN ? 'visible' : 'hidden');
      if (opacity <= HIDDEN) continue;
      const x = part.x.at(time) * scale;
      const y = (part.y.at(time) + part.drop.at(time) * 7) * scale;
      const edge = cssColour(part.line.at(time), night);
      put('opacity', opacity.toFixed(3));
      put('transform', `translate3d(${px(x)},${px(y)},0)`);
      put('width', px(part.width.at(time) * scale));
      put('height', px(part.height.at(time) * scale));
      put('border-radius', px(part.radius.at(time) * scale));
      put('background-color', cssColour(part.fill.at(time), night));
      put('color', cssColour(part.ink.at(time), night));
      put(
        'box-shadow',
        `inset 0 0 0 ${px(1.1 * scale)} ${edge}${shadowCss(part.shadow.at(time), scale, night)}`,
      );
      for (const entry of faces) {
        const { face, words } = entry;
        const seen = face.opacity.at(time);
        const zoom = (face.size.at(time) / face.largest).toFixed(4);
        const now = seen > HIDDEN ? `${seen.toFixed(3)}|${zoom}|${scale}` : '';
        if (now === entry.had) continue;
        entry.had = now;
        words.style.opacity = now ? seen.toFixed(3) : '0';
        if (!now) continue;
        const { align = 'start', inset = 0 } = face.box;
        const [left = '0', shift, origin] = ALIGNED[align](inset * scale);
        words.style.fontSize = px(face.largest * scale);
        words.style.left = left;
        words.style.transformOrigin = `${origin} 50%`;
        words.style.transform = `translate(${shift},-50%) scale(${zoom})`;
      }
    }
  };
};
