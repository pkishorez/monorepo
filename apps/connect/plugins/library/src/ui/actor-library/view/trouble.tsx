import { siteOf } from '../../../actions.ts';
import { XIcon } from 'lucide-react';
import { NotSaved } from '@kestack/connect-plugin/ui';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  isReachable,
  unsavedLinksOf,
  unsavedRenamesOf,
} from '../logic/shared/index.ts';
import type { Self } from './props.ts';

const nameOf = (url: string) => {
  try {
    return siteOf(url);
  } catch {
    return url;
  }
};

export function Troubles({ self }: { readonly self: Self }) {
  const { send } = self;
  const links = unsavedLinksOf(self);
  const renames = unsavedRenamesOf(self);
  if (links.length + renames.length === 0) return null;
  const rows = [
    ...links.map((each) => ({
      ...each,
      title: nameOf(each.change.url),
      text: each.refused ? 'That isn’t a link it can save' : 'Not saved',
    })),
    ...renames.map((each) => ({
      ...each,
      title: each.change._tag === 'Rename' ? each.change.to : '',
      text: `Not renamed on ${each.name}`,
    })),
  ];
  return (
    <ul aria-label="Not saved" className="mb-3 flex flex-col gap-2">
      {rows.map(({ computer, change, refused, title, text }) => (
        <li
          key={`${computer}:${title}:${text}`}
          className="flex items-center gap-2 rounded-surface bg-muted py-2 pr-1.5 pl-4"
        >
          <div className="min-w-0 flex-1">
            <p className="truncate text-label">{title}</p>
            <NotSaved
              text={text}
              about={title}
              online={isReachable(self, computer)}
              onRetry={
                refused
                  ? null
                  : () => send({ _tag: 'ChangeRetried', computer, change })
              }
            />
          </div>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={`Forget “${title}”`}
            onClick={() => send({ _tag: 'Dropped', computer, change })}
          >
            <XIcon aria-hidden />
          </Button>
        </li>
      ))}
    </ul>
  );
}
