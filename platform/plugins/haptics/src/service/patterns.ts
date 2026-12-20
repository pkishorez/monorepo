import type { ImpactStyle, NotificationType } from '../contract/index.ts';

export const PATTERNS = [
  'light',
  'medium',
  'heavy',
  'success',
  'warning',
  'error',
] as const;

export type Pattern = (typeof PATTERNS)[number];

type Native =
  | { readonly impact: ImpactStyle }
  | { readonly notification: NotificationType };

export const TABLE: Record<
  Pattern,
  { readonly native: Native; readonly web: ReadonlyArray<number> }
> = {
  light: { native: { impact: 'LIGHT' }, web: [10] },
  medium: { native: { impact: 'MEDIUM' }, web: [20] },
  heavy: { native: { impact: 'HEAVY' }, web: [40] },
  success: { native: { notification: 'SUCCESS' }, web: [15, 60, 25] },
  warning: { native: { notification: 'WARNING' }, web: [30, 120, 30] },
  error: { native: { notification: 'ERROR' }, web: [40, 60, 40, 60, 40] },
};
