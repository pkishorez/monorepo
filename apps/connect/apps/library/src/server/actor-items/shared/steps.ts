import type {
  Settings,
  Status,
  Step,
  VideoFacts,
} from '../../rpc/library/contract/index.ts';

const USES_CLAUDE = ['Light', 'Normal', 'Heavy'];

export const nextStep = (facts: VideoFacts): Step | null => {
  const { settings, transcript } = facts;
  const { shorten, summary } = settings;
  if (facts.title === null) return 'Describe';
  if (facts.original === null) return 'Download';
  const isHeard =
    shorten === 'None'
      ? !summary || transcript !== null
      : transcript === 'Speech';
  if (!isHeard) return 'Listen';
  if (USES_CLAUDE.includes(shorten) && !facts.cutsFound) return 'FindCuts';
  if ((facts.short?.shorten ?? 'None') !== shorten) return 'Cut';
  if (summary && !facts.summary) return 'Summarise';
  return null;
};

export const jobName = (step: Step | null, { shorten }: Settings) => {
  switch (step) {
    case 'Listen':
      return `Listen ${shorten === 'None'}`;
    case 'Cut':
      return `Cut ${shorten}`;
    default:
      return step;
  }
};

export const stepNeeded = ({
  status,
  ...facts
}: VideoFacts & { readonly status: Status }) =>
  status._tag === 'Failed' || status._tag === 'Deleting'
    ? null
    : nextStep(facts);
