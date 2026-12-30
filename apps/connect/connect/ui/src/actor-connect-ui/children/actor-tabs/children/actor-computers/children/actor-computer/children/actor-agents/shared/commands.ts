import type { AgentSeen } from '../../../../../../../../../../replica/index.ts';

const INSTALL = {
  Claude: 'curl -fsSL https://claude.ai/install.sh | bash',
  Codex: 'npm install -g @openai/codex',
  Antigravity: 'brew install --cask antigravity-cli',
} as const;

export const installCommand = (kind: AgentSeen['kind']) => INSTALL[kind];
