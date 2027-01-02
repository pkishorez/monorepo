import { useCallback } from 'react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Transcript } from '@kestack/web-platform/ui/blocks/chat';
import { Skeleton } from '@kestack/web-platform/ui/components/skeleton';
import { filesToSendSeen } from '../../../../../shared/index.ts';
import type { ChatShape } from '../shape.ts';
import { liveCard } from '../shared/index.ts';
import type { Line } from '../shared/index.ts';
import type { Picked } from './asked.tsx';
import { ChatLine } from './chat-line.tsx';

const keyOf = ({ key }: Line) => key;

export interface Talk {
  readonly self: ViewPropsOf<typeof ChatShape>;
  readonly isHere: boolean;
  readonly picked: Readonly<Record<string, Picked>>;
  readonly onPick: (request: string, picked: Picked) => void;
}

export function Conversation({
  self,
  isHere,
  picked,
  onPick,
  within,
  lines,
  pinned,
  label,
}: Talk & {
  readonly within: ReadonlyArray<string>;
  readonly lines: ReadonlyArray<Line>;
  readonly pinned: string | null;
  readonly label: string;
}) {
  const { props, model, send } = self;
  const toSend = filesToSendSeen(self);
  const draw = useCallback(
    (line: Line) => (
      <ChatLine
        line={line}
        self={{ props, model, send }}
        toSend={toSend}
        isHere={isHere}
        within={within}
        picked={picked}
        onPick={onPick}
      />
    ),
    [props, model, send, toSend, isHere, within, picked, onPick],
  );
  return (
    <Transcript
      id={[props.computer.computerId, props.chatId, ...within].join(' ')}
      items={lines}
      keyOf={keyOf}
      pinned={pinned}
      keeps={(line) => liveCard(self, line) !== null}
      label={label}
    >
      {draw}
    </Transcript>
  );
}

export function LoadingLines() {
  return (
    <div
      aria-hidden
      className="mx-auto flex min-h-0 w-full max-w-3xl flex-1 flex-col gap-4 px-4 pt-4 md:px-8"
    >
      <Skeleton className="ml-auto h-11 w-48 rounded-3xl" />
      <Skeleton className="h-4 w-full max-w-md" />
      <Skeleton className="h-4 w-full max-w-sm" />
    </div>
  );
}
