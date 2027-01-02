import type { ReactNode } from 'react';
import { cn } from '@kestack/web-platform/ui/foundations';

export function Choose({
  label,
  isMany = false,
  className,
  onChosen,
  children,
}: {
  readonly label: string;
  readonly isMany?: boolean;
  readonly className?: string;
  readonly onChosen: (files: ReadonlyArray<File>) => void;
  readonly children: ReactNode;
}) {
  return (
    <span
      className={cn(
        'relative grid place-items-center has-focus-visible:focus-ring',
        className,
      )}
    >
      {children}
      <input
        type="file"
        multiple={isMany}
        aria-label={label}
        className="absolute inset-0 size-full cursor-pointer rounded-[inherit] text-[0px] opacity-0 file:cursor-pointer"
        onChange={({ currentTarget }) => {
          const files = [...(currentTarget.files ?? [])];
          currentTarget.value = '';
          if (files.length > 0) onChosen(files);
        }}
      />
    </span>
  );
}
