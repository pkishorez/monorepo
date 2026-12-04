import { useMemo, type CSSProperties, type ReactNode } from 'react';
import { Code } from '@kestack/web-platform/ui/blocks/code';
import { Spinner } from '@kestack/web-platform/ui/components/spinner';
import { cn } from '@kestack/web-platform/ui/foundations';
import type { Call } from '../../../../../../logic/shared/index.ts';
import { useDrawn } from '../../../../drawn.ts';
import { hasAnsi, linesOf, type Span } from './ansi.ts';

const BOX =
  'max-h-80 min-w-0 overflow-auto overscroll-contain rounded-lg border border-border/70 bg-muted/40 px-3 py-2 font-mono text-[13px] leading-[1.375rem] whitespace-pre';

const styleOf = ({ style }: Span): CSSProperties => ({
  ...(style.fg === null ? {} : { color: style.fg }),
  ...(style.bg === null ? {} : { backgroundColor: style.bg }),
  ...(style.bold ? { fontWeight: 600 } : {}),
  ...(style.dim ? { opacity: 0.65 } : {}),
  ...(style.italic ? { fontStyle: 'italic' } : {}),
  ...(style.underline ? { textDecoration: 'underline' } : {}),
});

function Terminal({ text }: { readonly text: string }) {
  const lines = useMemo(() => linesOf(text), [text]);
  return (
    <>
      {lines.map((line, at) => (
        <span key={at}>
          {line.map((span, each) => (
            <span key={each} style={styleOf(span)}>
              {span.text}
            </span>
          ))}
          {at < lines.length - 1 && '\n'}
        </span>
      ))}
    </>
  );
}

export function Block({
  children,
  className,
}: {
  readonly children: ReactNode;
  readonly className?: string;
}) {
  return <div className={cn(BOX, className)}>{children}</div>;
}

export function Labelled({
  label,
  children,
}: {
  readonly label: string;
  readonly children: ReactNode;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <span className="text-caption text-muted-foreground">{label}</span>
      {children}
    </div>
  );
}

const NUMBERED = /^ *\d+\t/;

const unnumbered = (text: string) => {
  const lines = text.split('\n');
  return lines.every((line) => line === '' || NUMBERED.test(line))
    ? lines.map((line) => line.replace(NUMBERED, '')).join('\n')
    : text;
};

export function Output({
  call,
  label,
  language,
  terminal = false,
}: {
  readonly call: Call;
  readonly label?: string;
  readonly language?: string | undefined;
  readonly terminal?: boolean;
}) {
  const { running, reading } = useDrawn();
  const { result } = call;
  if (result === null)
    return running ? (
      <p className="flex items-center gap-2 text-caption text-muted-foreground">
        <Spinner /> Waiting for its output
      </p>
    ) : null;
  const loading =
    result.truncated && call.from !== null && reading.includes(call.from);
  const text = result.output.trim() === '' ? '(no output)' : result.output;
  const body =
    language !== undefined && !result.error && !terminal ? (
      <Code language={language} className="max-h-80 overflow-auto">
        {unnumbered(text)}
      </Code>
    ) : (
      <Block className={result.error ? 'text-failed-foreground' : ''}>
        {terminal || hasAnsi(text) ? <Terminal text={text} /> : text}
      </Block>
    );
  return (
    <div className="flex min-w-0 flex-col gap-1">
      {label === undefined ? body : <Labelled label={label}>{body}</Labelled>}
      {result.truncated && (
        <p className="flex items-center gap-2 text-caption text-muted-foreground">
          {loading && <Spinner />}
          {loading ? 'Loading the rest' : 'Cut short'}
        </p>
      )}
    </div>
  );
}
