import {
  FileArchiveIcon,
  FileAudioIcon,
  FileIcon,
  FileTextIcon,
  FileVideoCameraIcon,
  ImageIcon,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '@kestack/web-platform/ui/foundations';
import { fileLine } from '../../shared/index.ts';

const AROUND = 2 * Math.PI * 9;

export function Ring({
  percent,
  className,
}: {
  readonly percent: number;
  readonly className?: string;
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      strokeWidth={2.5}
      role="progressbar"
      aria-label="Uploading"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={percent}
      className={cn('size-6 -rotate-90 stroke-current', className)}
    >
      <circle cx={12} cy={12} r={9} className="opacity-25" />
      <circle
        cx={12}
        cy={12}
        r={9}
        strokeLinecap="round"
        strokeDasharray={AROUND}
        strokeDashoffset={AROUND * (1 - Math.max(percent, 4) / 100)}
        className="transition-[stroke-dashoffset] duration-300 ease-out motion-reduce:transition-none"
      />
    </svg>
  );
}

export function RingOver({ percent }: { readonly percent: number }) {
  return (
    <span className="absolute inset-0 grid place-items-center bg-black/35 text-white">
      <Ring percent={percent} />
    </span>
  );
}

const iconOf = (mediaType: string) => {
  if (mediaType.startsWith('image/')) return ImageIcon;
  if (mediaType.startsWith('video/')) return FileVideoCameraIcon;
  if (mediaType.startsWith('audio/')) return FileAudioIcon;
  if (/zip|compressed|x-tar/.test(mediaType)) return FileArchiveIcon;
  return /^text\/|pdf|json|document/.test(mediaType) ? FileTextIcon : FileIcon;
};

export function FileFace({
  file,
  percent = null,
  line,
}: {
  readonly file: {
    readonly name: string;
    readonly mediaType: string;
    readonly bytes: number;
  };
  readonly percent?: number | null;
  readonly line?: ReactNode;
}) {
  const Icon = iconOf(file.mediaType);
  return (
    <>
      <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-foreground/8 text-muted-foreground [&_svg]:size-5">
        {percent === null ? <Icon aria-hidden /> : <Ring percent={percent} />}
      </span>
      <span className="flex min-w-0 flex-1 flex-col text-left">
        <span className="truncate text-label font-medium text-foreground">
          {file.name}
        </span>
        <span className="truncate text-caption text-muted-foreground tabular-nums">
          {line ?? fileLine(file)}
        </span>
      </span>
    </>
  );
}
