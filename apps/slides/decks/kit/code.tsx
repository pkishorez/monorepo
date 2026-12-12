import { type CSSProperties, useEffect, useState } from 'react';
import { motion } from 'motion/react';
import type { createHighlighter } from 'shiki';
import { useSlide, useTheme } from './context.ts';
import { ease } from './motion.tsx';

type Highlighter = Awaited<ReturnType<typeof createHighlighter>>;

let highlighter: Promise<Highlighter> | undefined;

const LANGS = [
  'ts',
  'tsx',
  'js',
  'json',
  'bash',
  'css',
  'html',
  'python',
  'rust',
  'go',
  'sql',
  'swift',
];

const load = () =>
  (highlighter ??= import('shiki').then(({ createHighlighter }) =>
    createHighlighter({ themes: ['vitesse-dark'], langs: LANGS }),
  ));

interface Token {
  readonly content: string;
  readonly color?: string | undefined;
}

export function Code({
  code,
  lang = 'ts',
  size = 30,
  highlight,
  className,
  style,
}: {
  readonly code: string;
  readonly lang?: string;
  readonly size?: number;
  readonly highlight?: ReadonlyArray<ReadonlyArray<number>>;
  readonly className?: string;
  readonly style?: CSSProperties;
}) {
  const theme = useTheme();
  const { step } = useSlide();
  const text = code.replace(/^\n+|\s+$/g, '');
  const [lines, setLines] = useState<ReadonlyArray<ReadonlyArray<Token>>>(() =>
    text.split('\n').map((line) => [{ content: line }]),
  );
  useEffect(() => {
    let live = true;
    void load().then((shiki) => {
      if (!live) return;
      const { tokens } = shiki.codeToTokens(text, {
        lang: LANGS.includes(lang) ? (lang as 'ts') : 'ts',
        theme: 'vitesse-dark',
      });
      setLines(
        tokens.map((line) =>
          line.map(({ content, color }) => ({ content, color })),
        ),
      );
    });
    return () => {
      live = false;
    };
  }, [text, lang]);
  const focused = highlight?.[Math.min(step, highlight.length - 1)];
  return (
    <pre
      className={className}
      style={{
        fontFamily: theme.mono,
        fontSize: size,
        lineHeight: 1.6,
        margin: 0,
        padding: '40px 48px',
        borderRadius: 28,
        background: 'rgba(10,10,14,0.85)',
        boxShadow:
          'inset 0 0 0 1px rgba(255,255,255,0.08), 0 40px 100px -40px rgba(0,0,0,0.8)',
        overflow: 'hidden',
        ...style,
      }}
    >
      {lines.map((line, index) => {
        const dim =
          focused !== undefined &&
          focused.length > 0 &&
          !focused.includes(index + 1);
        return (
          <motion.div
            key={index}
            initial={false}
            animate={{
              opacity: dim ? 0.28 : 1,
              filter: dim ? 'blur(1.5px)' : 'blur(0px)',
            }}
            transition={{ duration: 0.45, ease: ease.out }}
            style={{ minHeight: '1.6em', whiteSpace: 'pre' }}
          >
            {line.map((token, at) => (
              <span key={at} style={{ color: token.color ?? theme.foreground }}>
                {token.content}
              </span>
            ))}
          </motion.div>
        );
      })}
    </pre>
  );
}
