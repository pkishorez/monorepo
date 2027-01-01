import {
  AsteriskIcon,
  HexagonIcon,
  PlaneIcon,
  SparkleIcon,
  SquareTerminalIcon,
  WaypointsIcon,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { MAIN_PROVIDERS } from '@kestack/connect-contracts/connect-server/for-connect-ui';
import { cn } from '@kestack/web-platform/ui/foundations';

type MainProvider = (typeof MAIN_PROVIDERS)[number]['id'];

const INK = 'bg-foreground text-background';

const MARKS: Record<
  MainProvider,
  { readonly Icon: LucideIcon; readonly color: string }
> = {
  claude: { Icon: AsteriskIcon, color: 'bg-claude text-white' },
  openai: { Icon: HexagonIcon, color: 'bg-chatgpt text-white' },
  xai: { Icon: WaypointsIcon, color: INK },
  'opencode-go': { Icon: SquareTerminalIcon, color: INK },
  'github-copilot': { Icon: PlaneIcon, color: 'bg-copilot text-white' },
  google: { Icon: SparkleIcon, color: 'bg-gemini text-white' },
};

const SIZES = {
  large: 'size-11 rounded-[0.875rem] text-title [&>svg]:size-6',
  small: 'size-9 rounded-[0.6875rem] text-control [&>svg]:size-5',
  tiny: 'size-5.5 rounded-inset text-[0.6875rem] [&>svg]:size-4',
};

const ownLetter = (main: string, name: string) =>
  (name.startsWith(main) ? name.slice(main.length) : '').trim().charAt(0);

export function AccountMark({
  provider,
  name,
  size,
}: {
  readonly provider: string;
  readonly name: string;
  readonly size: keyof typeof SIZES;
}) {
  const main = MAIN_PROVIDERS.find(({ id }) => id === provider);
  const mark = main === undefined ? null : MARKS[main.id];
  const letter =
    main === undefined || size === 'tiny' ? '' : ownLetter(main.name, name);
  return (
    <span
      aria-hidden
      className={cn(
        'relative grid shrink-0 place-items-center font-semibold',
        SIZES[size],
        mark === null ? 'bg-foreground/10 text-foreground' : mark.color,
      )}
    >
      {mark === null ? name.charAt(0).toUpperCase() : <mark.Icon />}
      {letter !== '' && (
        <span className="absolute -right-1 -bottom-1 min-w-4.5 rounded-full bg-popover px-1 text-center text-[0.6875rem]/4.5 font-semibold text-foreground ring-(length:--hairline) ring-border">
          {letter.toUpperCase()}
        </span>
      )}
    </span>
  );
}
