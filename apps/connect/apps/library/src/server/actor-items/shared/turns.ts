import { toolsFor } from '../../rpc/library/contract/index.ts';
import type {
  Step,
  Tool,
  ToolState,
} from '../../rpc/library/contract/index.ts';

export interface Need {
  readonly videoId: string;
  readonly step: Step | null;
  readonly working: boolean;
}

const AT_ONCE = { Describe: 2, Download: 2, Heavy: 1 } as const;

const LANES = ['Describe', 'Download', 'Heavy'] as const;

export const laneOf = (step: Step) =>
  step === 'Describe' || step === 'Download' ? step : 'Heavy';

export const turns = (
  needs: ReadonlyArray<Need>,
  tools: Readonly<Record<Tool, ToolState>>,
): ReadonlyArray<string> =>
  LANES.flatMap((lane) => {
    const inLane = needs.filter(
      ({ step }) => step !== null && laneOf(step) === lane,
    );
    const working = inLane.filter((need) => need.working);
    const able = inLane.filter(
      ({ step, working }) =>
        !working &&
        step !== null &&
        toolsFor(step).every((tool) => tools[tool] === 'Ready'),
    );
    return [
      ...working,
      ...able.slice(0, Math.max(0, AT_ONCE[lane] - working.length)),
    ].map(({ videoId }) => videoId);
  });

export const toolsAsked = (
  needs: ReadonlyArray<Need>,
  tools: Readonly<Record<Tool, ToolState>>,
): ReadonlyArray<Tool> => {
  const asked = new Set(
    needs.flatMap(({ step, working }) =>
      step === null || working ? [] : toolsFor(step),
    ),
  );
  return [...asked].filter(
    (tool) => tools[tool] === 'Missing' || tools[tool] === 'SignedOut',
  );
};
