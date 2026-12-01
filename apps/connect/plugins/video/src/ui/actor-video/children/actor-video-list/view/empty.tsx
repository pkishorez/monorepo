import { FilmIcon } from 'lucide-react';
import {
  Empty,
  EmptyDescription,
  EmptyIcon,
  EmptyTitle,
} from '@kestack/web-platform/ui/components/empty';

export function NoVideo({ none }: { readonly none: boolean }) {
  return (
    <Empty>
      <EmptyIcon>
        <FilmIcon aria-hidden />
      </EmptyIcon>
      <EmptyTitle>
        {none ? 'No Computer runs Video' : 'No videos yet'}
      </EmptyTitle>
      <EmptyDescription className="max-w-[30ch]">
        {none
          ? 'Add Video to one of your Computers, then come back.'
          : 'Paste a YouTube link. Video cuts silences, fillers, sponsor reads and small talk.'}
      </EmptyDescription>
    </Empty>
  );
}
