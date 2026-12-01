import { CircleAlertIcon, WifiOffIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '../../foundations/index.ts';
import {
  ACTION_CLASS,
  BANNER_CLASS,
  ICON_CLASS,
  ICON_VARIANT_CLASS,
  TEXT_CLASS,
  VARIANT_CLASS,
} from './styles.ts';
import type { StaleBannerVariant } from './styles.ts';

/*
 * One sentence over a screen that shows a last copy: offline, or a
 * refresh that failed. It is a status region, so a screen reader says it
 * when it appears, and it never takes the keyboard. A failed one may
 * carry one action, such as Retry.
 */

export type StaleBannerProps = {
  /** `stale` by default; `failed` for a refresh that failed while online. */
  readonly variant?: StaleBannerVariant;
  /** Its one action, such as `{ label: 'Retry', onClick }`. */
  readonly action?: {
    readonly label: string;
    readonly onClick: () => void;
    readonly disabled?: boolean;
  };
  /** Another icon than the variant's own: `wifi-off`, or `circle-alert` for failed. */
  readonly icon?: ReactNode;
  readonly className?: string;
  /** The sentence, with the age in `<b>`: "You’re offline. Showing what this phone saved <b>4 min ago</b>." */
  readonly children: ReactNode;
};

export function StaleBanner({
  variant = 'stale',
  action,
  icon,
  className,
  children,
}: StaleBannerProps) {
  const Icon = variant === 'failed' ? CircleAlertIcon : WifiOffIcon;
  return (
    <div
      role="status"
      data-variant={variant}
      className={cn(BANNER_CLASS, VARIANT_CLASS[variant], className)}
    >
      {icon ?? (
        <Icon
          aria-hidden
          className={cn(ICON_CLASS, ICON_VARIANT_CLASS[variant])}
        />
      )}
      <p className={TEXT_CLASS}>{children}</p>
      {action && (
        <button
          type="button"
          onClick={action.onClick}
          disabled={action.disabled}
          className={ACTION_CLASS}
        >
          {action.label}
        </button>
      )}
    </div>
  );
}
