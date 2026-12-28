import type {
  AgentSeen,
  AgentsSeen,
} from '../../../../../../../../replica/index.ts';
import { shortPath } from './agents.ts';

const KINDS = {
  Claude: {
    install: 'curl -fsSL https://claude.ai/install.sh | bash',
    signIn: 'claude auth login',
    setting: 'CLAUDE_CONFIG_DIR',
    makesFolder: true,
  },
  Codex: {
    install: 'npm install -g @openai/codex',
    signIn: 'codex login',
    setting: 'CODEX_HOME',
    makesFolder: false,
  },
} as const;

const PLAIN = /^[\w./~-]+$/;

const quoted = (path: string) => `'${path.replaceAll("'", "'\\''")}'`;

export const installCommand = (kind: AgentSeen['kind']) => KINDS[kind].install;

export const signInCommand = (
  { kind, home }: Pick<AgentSeen, 'kind' | 'home'>,
  { userHome, homes }: Pick<AgentsSeen, 'userHome' | 'homes'>,
) => {
  const { signIn, setting, makesFolder } = KINDS[kind];
  if (home === homes[kind]) return signIn;
  const short = shortPath(home, userHome);
  const folder = PLAIN.test(short) ? short : quoted(home);
  const making = makesFolder ? '' : `mkdir -p ${folder} && `;
  return `${making}${setting}=${folder} ${signIn}`;
};
