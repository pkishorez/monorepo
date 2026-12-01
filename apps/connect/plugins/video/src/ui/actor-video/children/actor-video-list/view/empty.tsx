import { FilmIcon } from 'lucide-react';
import {
  Empty,
  EmptyDescription,
  EmptyIcon,
  EmptyTitle,
} from '@kestack/web-platform/ui/components/empty';
import type { Placeholder } from '../logic/shared/index.ts';

const WORDS: Readonly<
  Record<Placeholder, { readonly title: string; readonly about: string }>
> = {
  none: {
    title: 'No Computer runs Video',
    about: 'Add Video to one of your Computers, then come back.',
  },
  first: {
    title: 'No videos yet',
    about:
      'Paste a YouTube link. Video cuts silences, fillers, sponsor reads and small talk.',
  },
  pick: {
    title: 'Pick a video',
    about: 'Or press N to shorten a new one.',
  },
};

export function NoVideo({
  placeholder,
}: {
  readonly placeholder: Placeholder;
}) {
  const { title, about } = WORDS[placeholder];
  return (
    <Empty className="flex-1">
      <EmptyIcon>
        <FilmIcon aria-hidden />
      </EmptyIcon>
      <EmptyTitle>{title}</EmptyTitle>
      <EmptyDescription className="max-w-[30ch]">{about}</EmptyDescription>
    </Empty>
  );
}
