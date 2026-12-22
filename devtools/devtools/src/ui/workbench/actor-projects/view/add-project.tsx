import { PlusIcon } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Dialog,
  DialogBar,
  DialogContent,
  DialogTitle,
  DialogTrigger,
} from '@kestack/web-platform/ui/components/dialog';
import {
  Field,
  FieldDescription,
  FieldLabel,
} from '@kestack/web-platform/ui/components/field';
import { Input } from '@kestack/web-platform/ui/components/input';
import { cn } from '@kestack/web-platform/ui/foundations';
import { SIDEBAR_ROW } from '../../../actor-app/view/shared/index.js';
import { isWholePath } from '../shared/index.js';

export function AddProject({
  onAdd,
}: {
  readonly onAdd: (folder: string) => void;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [folder, setFolder] = useState('');
  const [isRefused, setIsRefused] = useState(false);
  return (
    <Dialog
      phone="top"
      open={isOpen}
      onOpenChange={(next) => {
        setIsOpen(next);
        setFolder('');
        setIsRefused(false);
      }}
    >
      <DialogTrigger
        render={
          <button type="button" className={cn(SIDEBAR_ROW, 'gap-1.5 ps-6.5')} />
        }
      >
        <PlusIcon aria-hidden className="size-3.5 shrink-0" />
        Add project
      </DialogTrigger>
      <DialogContent>
        <form
          noValidate
          className="flex flex-col gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            if (!isWholePath(folder)) {
              setIsRefused(true);
              return;
            }
            onAdd(folder);
            setIsOpen(false);
          }}
        >
          <DialogBar>
            <DialogTitle>Add a project</DialogTitle>
            <Button type="submit" size="sm">
              Add
            </Button>
          </DialogBar>
          <Field>
            <FieldLabel>Folder</FieldLabel>
            <Input
              value={folder}
              placeholder="/Users/ada/code/shop"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              aria-invalid={isRefused}
              onChange={(event) => {
                setFolder(event.currentTarget.value);
                setIsRefused(false);
              }}
            />
            {isRefused ? (
              <p role="alert" className="text-caption text-destructive">
                Enter the folder’s whole path, like /Users/ada/code/shop.
              </p>
            ) : (
              <FieldDescription>
                A git repository with a workbench.ts at its root. Its worktrees
                are found for you.
              </FieldDescription>
            )}
          </Field>
        </form>
      </DialogContent>
    </Dialog>
  );
}
