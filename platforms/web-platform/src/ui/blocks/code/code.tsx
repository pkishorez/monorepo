import { useRef } from 'react';
import { cn } from '../../foundations/index.ts';
import { CopyButton } from '../../components/copy-button/index.ts';
import {
  BOX_CLASS,
  SCROLL_CLASS,
  useHighlight,
  useSeen,
  Words,
} from './highlight/index.ts';
import { COPY_CLASS, PRE_CLASS } from './styles.ts';

export type CodeProps = {
  /** The source. */
  readonly children: string;
  /** Its language, a name, an extension or a file's name; plain without one. */
  readonly language?: string | undefined;
  /** Still arriving: shown plain until it ends, so it is parsed once. */
  readonly streaming?: boolean;
  /** Whether a button copies it, on by default. */
  readonly copy?: boolean;
  /** For placing it only, added last. */
  readonly className?: string;
};

export function Code({
  children,
  language,
  streaming = false,
  copy = true,
  className,
}: CodeProps) {
  const source = children.replace(/\n$/, '');
  const box = useRef<HTMLDivElement>(null);
  const ready = useSeen(box) && !streaming;
  const lines = useHighlight(source, language, ready);
  return (
    <div ref={box} data-slot="code" className={cn(BOX_CLASS, className)}>
      <div className={SCROLL_CLASS}>
        <pre className={PRE_CLASS}>
          <code>
            {lines.map((line, at) => (
              <span key={at}>
                <Words line={line} />
                {at < lines.length - 1 && '\n'}
              </span>
            ))}
          </code>
        </pre>
      </div>
      {copy && (
        <div className={COPY_CLASS}>
          <CopyButton text={source} label="Copy the code" />
        </div>
      )}
    </div>
  );
}
