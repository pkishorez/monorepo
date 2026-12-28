import { ChevronRight } from 'lucide-react';
import type { ReactNode } from 'react';
import { Card, Skeleton, SkeletonText } from '../shared/ui/index.ts';

const ROW = 'flex min-h-[68px] w-full items-center gap-3.5 py-3 pl-4';

export function Section({
  title,
  lead,
  count = 0,
  action,
  loading = false,
  children,
}: {
  title: string;
  lead?: string;
  count?: number;
  action?: ReactNode;
  loading?: boolean;
  children: ReactNode;
}) {
  const words = (text: string) =>
    loading ? <SkeletonText>{text}</SkeletonText> : text;
  return (
    <section
      className="flex flex-col gap-4"
      aria-label={loading ? undefined : title}
    >
      <div className="flex flex-col gap-1">
        <div className="flex min-h-8 flex-wrap items-center justify-between gap-x-4 gap-y-1">
          <h2 className="text-[17px] font-semibold">
            {words(title)}
            {count > 0 ? (
              <span className="ml-1.5 font-normal tabular-nums text-faint">
                {count}
              </span>
            ) : null}
          </h2>
          {action}
        </div>
        {lead ? (
          <p className="max-w-[65ch] text-sm text-muted-fg text-pretty">
            {words(lead)}
          </p>
        ) : null}
      </div>
      {children}
    </section>
  );
}

export function Rows({ children }: { children: ReactNode }) {
  return (
    <Card className="w-full overflow-hidden">
      <ul className="divide-y divide-line">{children}</ul>
    </Card>
  );
}

function Words({ title, detail }: { title: ReactNode; detail: ReactNode }) {
  return (
    <span className="block min-w-0 flex-1">
      <span className="block font-medium break-words">{title}</span>
      <span className="mt-0.5 block text-sm text-muted-fg text-pretty">
        {detail}
      </span>
    </span>
  );
}

export function Row({
  icon,
  title,
  detail,
  action,
}: {
  icon: ReactNode;
  title: string;
  detail: ReactNode;
  action: ReactNode;
}) {
  return (
    <li className={`${ROW} pr-3`}>
      {icon}
      <Words title={title} detail={detail} />
      {action}
    </li>
  );
}

export function OpeningRow({
  icon,
  title,
  detail,
  onOpen,
}: {
  icon: ReactNode;
  title: string;
  detail: ReactNode;
  onOpen: (row: HTMLElement) => void;
}) {
  return (
    <li>
      <button
        type="button"
        aria-haspopup="dialog"
        onClick={(event) => onOpen(event.currentTarget)}
        className={`${ROW} pr-4 text-left transition-[background-color] duration-150 ease-out hover:bg-hover focus-visible:-outline-offset-2 active:bg-muted motion-reduce:transition-none`}
      >
        {icon}
        <Words title={title} detail={detail} />
        <ChevronRight
          aria-hidden="true"
          className="size-[18px] shrink-0 text-faint"
        />
      </button>
    </li>
  );
}

export function Parts({ parts }: { parts: ReadonlyArray<ReactNode> }) {
  return (
    <span className="block overflow-hidden">
      <span className="-ml-4 flex flex-wrap">
        {parts.map((part, index) => (
          <span
            key={index}
            className="flex max-w-full before:w-4 before:shrink-0 before:text-center before:content-['·'/'']"
          >
            <span className="min-w-0 break-words">{part}</span>
          </span>
        ))}
      </span>
    </span>
  );
}

export function EmptyRow({ children }: { children: ReactNode }) {
  return (
    <Card className="flex min-h-[68px] items-center px-4 py-3 text-sm text-muted-fg text-pretty">
      {children}
    </Card>
  );
}

export function SkeletonRows({ count }: { count: number }) {
  return (
    <Rows>
      {Array.from({ length: count }, (_, index) => (
        <li key={index} aria-hidden="true" className={`${ROW} pr-4`}>
          <Skeleton className="size-9 shrink-0 rounded-lg" />
          <Words
            title={<SkeletonText>Chrome on macOS</SkeletonText>}
            detail={<SkeletonText>Active 5 minutes ago</SkeletonText>}
          />
        </li>
      ))}
    </Rows>
  );
}
