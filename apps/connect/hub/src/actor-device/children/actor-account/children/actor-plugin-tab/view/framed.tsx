import { IFrame } from '@kestack/web-platform/ui/components/iframe';

const SANDBOX = 'allow-scripts';
import type {
  FrameAt,
  FrameMark,
} from '../../../../../../services/frames/contract/index.ts';
import { Logo } from '../../../../../view/shared/index.ts';

export function Framed({
  url,
  title,
  at,
  sandboxed,
  ready,
  onLoad,
}: {
  readonly url: string;
  readonly title: string;
  readonly at: FrameAt;
  readonly sandboxed: boolean;
  readonly ready: boolean;
  readonly onLoad: () => void;
}) {
  const mark: FrameMark = { 'data-app-frame': `${at.plugin}/${at.account}` };
  return (
    <IFrame
      src={url}
      title={title}
      {...mark}
      {...(sandboxed ? { sandbox: SANDBOX } : {})}
      allow="clipboard-read; clipboard-write; fullscreen"
      ready={ready}
      fallback={
        <div className="pb-(--tab-bar-room)">
          <Opening title={title} doing="Opening" />
        </div>
      }
      onLoad={onLoad}
      className="min-h-0 w-full flex-1"
    />
  );
}

export function Opening({
  title,
  doing,
}: {
  readonly title: string;
  readonly doing: 'Opening' | 'Downloading';
}) {
  return (
    <div
      role="status"
      aria-label={`${doing} ${title}`}
      className="relative grid place-items-center"
    >
      <Logo state="busy" size="bar" />
      <p
        aria-hidden
        className="absolute top-full animate-arrive pt-2 text-caption whitespace-nowrap text-muted-foreground [animation-delay:2s] motion-reduce:animate-none"
      >
        {doing} {title}…
      </p>
    </div>
  );
}
