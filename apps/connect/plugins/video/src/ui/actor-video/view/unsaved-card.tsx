import { LinkIcon, XIcon } from 'lucide-react';
import { motion } from 'motion/react';
import { NotSaved } from '@kestack/connect-plugin/ui';
import { Button } from '@kestack/web-platform/ui/components/button';
import type { UnsavedLink } from '../logic/shared/index.ts';

const EASE_OUT = [0.32, 0.72, 0, 1] as const;

export function UnsavedCard({
  link,
  online,
  onRetry,
  onDrop,
}: {
  readonly link: UnsavedLink;
  readonly online: boolean;
  readonly onRetry: () => void;
  readonly onDrop: () => void;
}) {
  const { url } = link.change;
  return (
    <motion.li
      layout="position"
      initial={{ opacity: 0, y: -8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, transition: { duration: 0.15, ease: EASE_OUT } }}
      transition={{ duration: 0.24, ease: EASE_OUT }}
      className="flex flex-col gap-2.5"
    >
      <span className="grid aspect-video w-full place-items-center rounded-xl bg-foreground/[0.055] text-muted-foreground">
        <LinkIcon aria-hidden strokeWidth={1.5} className="size-8" />
      </span>
      <div className="flex items-start gap-2">
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <p className="line-clamp-2 text-control font-medium wrap-anywhere">
            {url}
          </p>
          <NotSaved
            text={link.refused ? 'This isn’t a web link' : 'Not saved'}
            about={url}
            online={online}
            onRetry={link.refused ? null : onRetry}
          />
        </div>
        <Button
          variant="ghost"
          size="icon"
          aria-label={`Remove ${url}`}
          onClick={onDrop}
          className="-mr-2 shrink-0 text-muted-foreground"
        >
          <XIcon aria-hidden />
        </Button>
      </div>
    </motion.li>
  );
}
