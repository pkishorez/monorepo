import type { AccountStatus, PlanLimits } from '@kestack/ai-toolkit/accounts';
import type {
  AgentStatus,
  AgentUsage,
} from '@kestack/connect-contracts/connect-server/for-connect-ui';

export const seenStatus = (status: AccountStatus): AgentStatus =>
  status._tag === 'Ready'
    ? {
        _tag: 'Ready',
        account: status.email,
        plan: status.plan,
        models: status.models.map(
          ({ id, name, efforts, speeds, default: isRecommended }) => ({
            id,
            name,
            efforts,
            speeds,
            isRecommended,
          }),
        ),
      }
    : status;

export const seenUsage = ({ windows, extra }: PlanLimits): AgentUsage => ({
  windows: windows.map(({ span, about, used, resetsAt }) => ({
    span,
    about,
    left: 100 - used,
    fullAt: resetsAt,
  })),
  extra,
});
