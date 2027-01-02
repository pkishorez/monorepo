import type { OwnToolName } from '@kestack/connect-contracts/connect-server/for-connect-ui';
import { localAppTools } from './own-tools/local-apps.ts';
import { memoryTools } from './own-tools/memories.ts';
import { scheduleTools } from './own-tools/schedules.ts';

const OWN_TOOLS = {
  ...scheduleTools,
  ...memoryTools,
  ...localAppTools,
} satisfies Record<OwnToolName, unknown>;

type CardIn = NonNullable<(typeof OWN_TOOLS)[keyof typeof OWN_TOOLS]>;

export type OwnCard = NonNullable<ReturnType<CardIn>>;

export const isOwn = (tool: string): tool is keyof typeof OWN_TOOLS =>
  Object.hasOwn(OWN_TOOLS, tool);

export const ownCard = (
  tool: keyof typeof OWN_TOOLS,
  answer: string | undefined,
): OwnCard | null => OWN_TOOLS[tool]?.(answer) ?? null;
