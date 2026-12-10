import type { ButtonHTMLAttributes, ReactNode } from 'react';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';
type Size = 'sm' | 'md';

const VARIANTS: Record<Variant, string> = {
  primary:
    'bg-spot text-spot-ink shadow-[inset_0_1px_0_oklch(1_0_0/0.35),0_1px_2px_oklch(0_0_0/0.4)] hover:brightness-105',
  secondary:
    'bg-raised text-ink shadow-[inset_0_0_0_1px_var(--color-line-strong),inset_0_1px_0_oklch(1_0_0/0.05)] hover:bg-[oklch(0.27_0.006_270)]',
  ghost: 'text-ink-soft hover:bg-raised hover:text-ink',
  danger:
    'bg-[oklch(0.67_0.2_25/0.14)] text-[oklch(0.8_0.12_25)] shadow-[inset_0_0_0_1px_oklch(0.67_0.2_25/0.35)] hover:bg-[oklch(0.67_0.2_25/0.22)]',
};

const SIZES: Record<Size, string> = {
  sm: 'h-7 gap-1.5 rounded-md px-2.5 text-[12.5px]',
  md: 'h-9 gap-2 rounded-lg px-3.5 text-[13.5px]',
};

export function Button({
  variant = 'secondary',
  size = 'md',
  icon,
  className = '',
  children,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  readonly variant?: Variant;
  readonly size?: Size;
  readonly icon?: ReactNode;
}) {
  return (
    <button
      type="button"
      className={`no-drag inline-flex shrink-0 items-center justify-center font-medium whitespace-nowrap transition-[background-color,filter,scale,color] duration-150 ease-out select-none active:scale-[0.97] disabled:pointer-events-none disabled:opacity-45 ${VARIANTS[variant]} ${SIZES[size]} ${className}`}
      {...rest}
    >
      {icon}
      {children}
    </button>
  );
}
