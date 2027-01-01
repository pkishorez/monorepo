import { AsteriskIcon, OrbitIcon, SquareTerminalIcon } from 'lucide-react';
import { cn } from '@kestack/web-platform/ui/foundations';
import type { AgentSeen } from '../../../../../../../replica/index.ts';

const MARKS = {
  Claude: { Icon: AsteriskIcon, color: 'bg-claude' },
  Codex: { Icon: SquareTerminalIcon, color: 'bg-codex' },
  Antigravity: { Icon: OrbitIcon, color: 'bg-antigravity' },
} as const satisfies Record<AgentSeen['kind'], unknown>;

const SIZES = {
  large: 'size-11 rounded-[0.875rem] [&>svg]:size-6',
  small: 'size-9 rounded-[0.6875rem] [&>svg]:size-5',
  tiny: 'size-5.5 rounded-inset [&>svg]:size-4',
};

const ownLetter = (kind: string, name: string) =>
  (name.startsWith(kind) ? name.slice(kind.length) : name).trim().charAt(0);

export function AgentMark({
  kind,
  name,
  size,
}: {
  readonly kind: AgentSeen['kind'];
  readonly name: string;
  readonly size: keyof typeof SIZES;
}) {
  const { Icon, color } = MARKS[kind];
  const letter = size === 'tiny' ? '' : ownLetter(kind, name);
  return (
    <span
      aria-hidden
      className={cn(
        'relative grid shrink-0 place-items-center text-white',
        SIZES[size],
        color,
      )}
    >
      <Icon />
      {letter !== '' && (
        <span className="absolute -right-1 -bottom-1 min-w-4.5 rounded-full bg-popover px-1 text-center text-[0.6875rem]/4.5 font-semibold text-foreground ring-(length:--hairline) ring-border">
          {letter.toUpperCase()}
        </span>
      )}
    </span>
  );
}
