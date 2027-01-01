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
import { Panel } from '../../../shared/panel/index.ts';

const LOGOS = [
  { name: 'AnthropicIcon', Logo: AnthropicIcon },
  { name: 'ClaudeIcon', Logo: ClaudeIcon },
  { name: 'CohereIcon', Logo: CohereIcon },
  { name: 'DeepSeekIcon', Logo: DeepSeekIcon },
  { name: 'GeminiIcon', Logo: GeminiIcon },
  { name: 'GitHubCopilotIcon', Logo: GitHubCopilotIcon },
  { name: 'GrokIcon', Logo: GrokIcon },
  { name: 'GroqIcon', Logo: GroqIcon },
  { name: 'KimiIcon', Logo: KimiIcon },
  { name: 'MistralIcon', Logo: MistralIcon },
  { name: 'OpenAiIcon', Logo: OpenAiIcon },
  { name: 'OpenCodeIcon', Logo: OpenCodeIcon },
  { name: 'OpenRouterIcon', Logo: OpenRouterIcon },
  { name: 'PerplexityIcon', Logo: PerplexityIcon },
  { name: 'TogetherIcon', Logo: TogetherIcon },
];

export function Logos() {
  return (
    <Panel>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {LOGOS.map(({ name, Logo }) => (
          <li
            key={name}
            className="flex flex-col items-center gap-3 rounded-xl border border-border p-4"
          >
            <Logo className="size-8" />
            <code className="font-mono text-caption text-muted-foreground">
              {name}
            </code>
          </li>
        ))}
      </ul>
    </Panel>
  );
}
