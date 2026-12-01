import { FilmIcon } from 'lucide-react';
import {
  Empty,
  EmptyDescription,
  EmptyIcon,
  EmptyTitle,
} from '@kestack/web-platform/ui/components/empty';

export function VideoEmpty() {
  return (
    <Empty className="flex-1">
      <EmptyIcon>
        <FilmIcon aria-hidden />
      </EmptyIcon>
      <EmptyTitle>Pick a video</EmptyTitle>
      <EmptyDescription>Or press N to shorten a new one.</EmptyDescription>
    </Empty>
  );
}
