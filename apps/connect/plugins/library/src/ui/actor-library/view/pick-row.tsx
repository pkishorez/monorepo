import { CheckIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import {
  ListCaption,
  ListText,
  ListTitle,
  rowClass,
} from '@kestack/web-platform/ui/blocks/list';

export function PickRow({
  title,
  text = null,
  icon = null,
  picked,
  disabled = false,
  onPick,
}: {
  readonly title: string;
  readonly text?: string | null;
  readonly icon?: ReactNode;
  readonly picked: boolean;
  readonly disabled?: boolean;
  readonly onPick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={picked}
      disabled={disabled}
      onClick={onPick}
      className={rowClass({ lines: text === null ? 1 : 2 })}
    >
      {icon}
      <ListText>
        <ListTitle>{title}</ListTitle>
        {text !== null && <ListCaption>{text}</ListCaption>}
      </ListText>
      {picked && (
        <CheckIcon
          aria-hidden
          strokeWidth={2.5}
          className="size-4.5 shrink-0"
        />
      )}
    </button>
  );
}
