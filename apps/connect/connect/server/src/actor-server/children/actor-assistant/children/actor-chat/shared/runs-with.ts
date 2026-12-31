import type { Model, StartInput } from '@kestack/ai-toolkit/agent';
import type { ChatSettings } from '@kestack/connect-contracts/connect-server/for-connect-ui';

const STANDARD = 'standard';

const WEB_SEARCH = { true: 'live', false: 'disabled' } as const;

const modelOf = (settings: ChatSettings): Model => ({
  ...(settings.model === null ? {} : { id: settings.model }),
  ...(settings.effort === null ? {} : { effort: settings.effort }),
  ...(settings._tag === 'Antigravity'
    ? {}
    : { speed: settings.speed ?? STANDARD }),
});

export const runsWith = (
  settings: ChatSettings,
): Pick<StartInput, 'model' | 'native'> => ({
  model: modelOf(settings),
  ...(settings._tag === 'Codex' && settings.webSearch !== null
    ? {
        native: {
          thread: {
            config: { web_search: WEB_SEARCH[`${settings.webSearch}`] },
          },
        },
      }
    : {}),
});
