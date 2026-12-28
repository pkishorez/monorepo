import { readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { createInterface } from 'node:readline';

const VERSION = '9.9.9 (pretend)';

const MODELS = [
  {
    value: 'default',
    displayName: 'Default',
    description: 'Sonnet, for most work',
    supportedEffortLevels: ['low', 'medium', 'high'],
  },
  {
    value: 'opus',
    displayName: 'Opus',
    description: 'For the hardest work',
    supportedEffortLevels: ['low', 'medium', 'high', 'xhigh', 'max'],
  },
  { value: 'haiku', displayName: 'Haiku', description: 'Quick answers' },
];

const say = (line: object) => process.stdout.write(`${JSON.stringify(line)}\n`);

const account = () => {
  try {
    const { oauthAccount } = JSON.parse(
      readFileSync(
        join(process.env['CLAUDE_CONFIG_DIR'] ?? homedir(), '.claude.json'),
        'utf8',
      ),
    );
    return { email: oauthAccount.emailAddress, apiProvider: 'firstParty' };
  } catch {
    return { apiProvider: 'firstParty' };
  }
};

const ANSWERS: Record<string, () => object> = {
  initialize: () => ({
    commands: [],
    agents: [],
    output_style: 'default',
    available_output_styles: ['default'],
    models: MODELS,
    account: account(),
    claude_code_version: VERSION,
  }),
  get_usage: () => ({
    subscription_type: 'max',
    rate_limits_available: false,
    rate_limits: null,
  }),
};

if (process.argv.includes('--version')) {
  process.stdout.write(`${VERSION}\n`);
  process.exit();
}

for await (const line of createInterface({ input: process.stdin })) {
  const said = JSON.parse(line);
  if (said.type !== 'control_request') continue;
  const { request_id, request } = said;
  say({
    type: 'control_response',
    response: {
      subtype: 'success',
      request_id,
      response: ANSWERS[request.subtype]?.() ?? {},
    },
  });
}
