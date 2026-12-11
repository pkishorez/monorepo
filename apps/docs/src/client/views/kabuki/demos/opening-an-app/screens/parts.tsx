import { createContext, use } from 'react';
import type { ReactNode } from 'react';
import { AnimatePresence, motion } from 'motion/react';

export const EASE = [0.32, 0.72, 0, 1] as const;

export const PastContext = createContext(false);

export function Button({
  onClick,
  tone = 'quiet',
  disabled,
  label,
  busy = false,
  busyLabel,
  className = '',
  children,
}: {
  readonly onClick: () => void;
  readonly tone?: 'primary' | 'quiet' | 'icon';
  readonly disabled?: boolean;
  readonly label?: string;
  readonly busy?: boolean;
  readonly busyLabel?: ReactNode;
  readonly className?: string;
  readonly children: ReactNode;
}) {
  const past = use(PastContext);
  return (
    <motion.button
      type="button"
      onClick={onClick}
      disabled={disabled || past || busy}
      aria-label={label}
      aria-busy={busy || undefined}
      title={label}
      layout
      whileTap={{ scale: 0.97 }}
      transition={{
        layout: { duration: 0.3, ease: EASE },
        scale: { duration: 0.15, ease: 'easeOut' },
      }}
      style={{ borderRadius: 8 }}
      className={`relative inline-flex shrink-0 items-center justify-center overflow-hidden text-[13px] font-medium whitespace-nowrap transition-[background-color,color,opacity] duration-200 ease-out outline-offset-2 focus-visible:outline-2 focus-visible:outline-ring disabled:pointer-events-none ${
        busy ? '' : 'disabled:opacity-40'
      } ${
        tone === 'primary'
          ? `h-9 px-4 ${
              busy
                ? 'bg-transparent text-muted-foreground'
                : 'bg-primary text-primary-foreground hover:bg-primary/90'
            }`
          : tone === 'icon'
            ? 'size-8 text-muted-foreground hover:bg-muted hover:text-foreground [&_svg]:size-4'
            : `h-8 px-3 ${
                busy
                  ? 'text-muted-foreground/80'
                  : 'text-muted-foreground hover:bg-muted hover:text-foreground'
              }`
      } ${className}`}
    >
      <AnimatePresence initial={false} mode="popLayout">
        <motion.span
          key={busy ? 'busy' : 'idle'}
          layout="position"
          initial={{ opacity: 0, y: 6, filter: 'blur(2px)' }}
          animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
          exit={{ opacity: 0, y: -6, filter: 'blur(2px)' }}
          transition={{ duration: 0.22, ease: EASE }}
          className="inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
        >
          {busy ? (
            <>
              <Spinner /> {busyLabel}
            </>
          ) : (
            children
          )}
        </motion.span>
      </AnimatePresence>
    </motion.button>
  );
}

export function Spinner({ className = '' }: { readonly className?: string }) {
  return (
    <span
      aria-hidden
      className={`inline-block size-3.5 animate-spin rounded-full border-[1.5px] border-current border-t-transparent motion-reduce:animate-none ${className}`}
    />
  );
}

export const Wide = ({ children }: { readonly children: ReactNode }) => (
  <span className="hidden @md:inline">{children}</span>
);

export function Clock({ at }: { readonly at: number }) {
  const seconds = Math.floor(at / 1000);
  return (
    <span className="tabular-nums">
      {Math.floor(seconds / 60)}:{`${seconds % 60}`.padStart(2, '0')}
    </span>
  );
}
