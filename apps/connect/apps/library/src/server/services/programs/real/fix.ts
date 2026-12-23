import type {
  Tool,
  ToolSeen,
  ToolState,
} from '../../../rpc/library/contract/index.ts';

const COMMANDS: Readonly<
  Partial<Record<NodeJS.Platform, Readonly<Record<Tool, string>>>>
> = {
  darwin: {
    'yt-dlp': 'brew install yt-dlp',
    ffmpeg: 'brew install ffmpeg',
    'Claude Code': 'curl -fsSL https://claude.ai/install.sh | bash',
  },
  linux: {
    'yt-dlp': 'pipx install yt-dlp',
    ffmpeg: 'sudo apt install ffmpeg',
    'Claude Code': 'curl -fsSL https://claude.ai/install.sh | bash',
  },
};

export const fixFor = (
  platform: NodeJS.Platform,
  tool: Tool,
  state: ToolState,
): ToolSeen['fix'] =>
  state === 'Ready' || state === 'Checking'
    ? null
    : state === 'SignedOut'
      ? {
          text: `Sign in to ${tool} on this Computer. Run this, then type /login.`,
          command: 'claude',
        }
      : {
          text: `Install ${tool} on this Computer.`,
          command: COMMANDS[platform]?.[tool] ?? null,
        };
