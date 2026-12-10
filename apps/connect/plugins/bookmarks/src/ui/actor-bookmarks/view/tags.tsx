import { PlusIcon } from 'lucide-react';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Drawer,
  DrawerActions,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerTitle,
} from '@kestack/web-platform/ui/components/drawer';
import { Input } from '@kestack/web-platform/ui/components/input';
import type { Shown } from '../logic/shared/index.ts';

const typedOf = (draft: string) =>
  draft
    .split(',')
    .map((tag) => tag.trim().toLowerCase())
    .filter((tag) => tag !== '');

const withTag = (draft: string, tag: string) => {
  const typed = typedOf(draft);
  return [...typed, tag].join(', ');
};

export function Tags({
  bookmark,
  draft,
  known,
  onDraft,
  onSave,
  onClose,
}: {
  readonly bookmark: Shown | null;
  readonly draft: string;
  readonly known: ReadonlyArray<string>;
  readonly onDraft: (text: string) => void;
  readonly onSave: () => void;
  readonly onClose: () => void;
}) {
  const typed = typedOf(draft);
  const offered = known.filter((tag) => !typed.includes(tag)).slice(0, 8);
  return (
    <Drawer
      open={bookmark !== null}
      onOpenChange={(open: boolean) => {
        if (!open) onClose();
      }}
    >
      <DrawerContent>
        <DrawerTitle>Tags</DrawerTitle>
        <DrawerDescription className="line-clamp-2">
          {bookmark?.title ?? ''}
        </DrawerDescription>
        <form
          id="bookmark-tags"
          onSubmit={(event) => {
            event.preventDefault();
            onSave();
          }}
          className="flex flex-col gap-3"
        >
          <Input
            aria-label="Tags, separated by commas"
            placeholder="recipes, to watch"
            value={draft}
            onValueChange={onDraft}
            autoComplete="off"
            autoCapitalize="off"
            enterKeyHint="done"
          />
          {offered.length > 0 && (
            <ul aria-label="Tags in use" className="flex flex-wrap gap-1.5">
              {offered.map((tag) => (
                <li key={tag}>
                  <Button
                    type="button"
                    variant="secondary"
                    size="xs"
                    onClick={() => onDraft(withTag(draft, tag))}
                  >
                    <PlusIcon aria-hidden />
                    {tag}
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </form>
        <DrawerActions>
          <DrawerClose render={<Button variant="secondary" />}>
            Cancel
          </DrawerClose>
          <Button type="submit" form="bookmark-tags">
            Save
          </Button>
        </DrawerActions>
      </DrawerContent>
    </Drawer>
  );
}
