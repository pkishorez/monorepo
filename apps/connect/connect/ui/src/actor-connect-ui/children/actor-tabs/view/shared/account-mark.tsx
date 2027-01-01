import type { ComponentType } from 'react';
import { MAIN_PROVIDERS } from '@kestack/connect-contracts/connect-server/for-connect-ui';
import {
  AnthropicIcon,
  ClaudeIcon,
  CohereIcon,
  DeepSeekIcon,
  GeminiIcon,
  GitHubCopilotIcon,
  GrokIcon,
  GroqIcon,
  KimiIcon,
  MistralIcon,
  OpenAiIcon,
  OpenCodeIcon,
  OpenRouterIcon,
  PerplexityIcon,
  TogetherIcon,
} from '@kestack/web-platform/ui/components/brand-icons';
import type { BrandIconProps } from '@kestack/web-platform/ui/components/brand-icons';
import { cn } from '@kestack/web-platform/ui/foundations';

type Logo = ComponentType<BrandIconProps>;

const MAIN_LOGOS = {
  claude: ClaudeIcon,
  openai: OpenAiIcon,
  xai: GrokIcon,
  'opencode-go': OpenCodeIcon,
  'github-copilot': GitHubCopilotIcon,
  google: GeminiIcon,
} satisfies Record<(typeof MAIN_PROVIDERS)[number]['id'], Logo>;

const LOGOS: ReadonlyMap<string, Logo> = new Map<string, Logo>(
  Object.entries({
    ...MAIN_LOGOS,
    anthropic: AnthropicIcon,
    cohere: CohereIcon,
    deepseek: DeepSeekIcon,
    groq: GroqIcon,
    mistral: MistralIcon,
    moonshotai: KimiIcon,
    opencode: OpenCodeIcon,
    openrouter: OpenRouterIcon,
    perplexity: PerplexityIcon,
    togetherai: TogetherIcon,
  }),
);

const SIZES = {
  glyph: 'size-9 rounded-control bg-foreground/7 text-control [&>svg]:size-5',
  bare: 'size-6 text-label [&>svg]:size-5',
  small: 'size-4 text-caption [&>svg]:size-4',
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
  const Logo = LOGOS.get(provider);
  const letter =
    main === undefined || size !== 'glyph' ? '' : ownLetter(main.name, name);
  return (
    <span
      aria-hidden
      className={cn(
        'relative grid shrink-0 place-items-center font-semibold text-foreground',
        SIZES[size],
      )}
    >
      {Logo === undefined ? name.charAt(0).toUpperCase() : <Logo />}
      {letter !== '' && (
        <span className="absolute -right-1 -bottom-1 min-w-4.5 rounded-full bg-popover px-1 text-center text-[0.6875rem]/4.5 font-semibold text-foreground ring-(length:--hairline) ring-border">
          {letter.toUpperCase()}
        </span>
      )}
    </span>
  );
}
