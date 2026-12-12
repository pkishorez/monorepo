import type { ReactNode } from 'react';
import { Frame } from './shared/index.js';
import { TitleButton } from './title.js';

const NOTHING = { tone: null, text: '' } as const;

export function Still({
  title,
  children,
}: {
  readonly title: string;
  readonly children?: ReactNode;
}) {
  return (
    <Frame
      title={
        <div className="min-w-0">
          <h1 className="sr-only">{title}</h1>
          <TitleButton title={title} line={NOTHING} disabled />
        </div>
      }
    >
      <div>{children}</div>
    </Frame>
  );
}
