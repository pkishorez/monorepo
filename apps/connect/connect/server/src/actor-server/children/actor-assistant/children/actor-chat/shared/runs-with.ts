import type { StartInput } from '@kestack/ai-toolkit/agent';
import type { ChatSettings } from '@kestack/connect-contracts/connect-server/for-connect-ui';

const STANDARD = 'standard';

export const runsWith = ({
  model,
  effort,
  speed,
}: ChatSettings): Pick<StartInput, 'model'> => ({
  model: {
    ...(model === null ? {} : { id: model }),
    ...(effort === null ? {} : { effort }),
    speed: speed ?? STANDARD,
  },
});
