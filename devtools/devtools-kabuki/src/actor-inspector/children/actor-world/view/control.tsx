import { useState } from 'react';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Dialog,
  DialogActions,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@kestack/web-platform/ui/components/dialog';
import { draftOf, valueOf } from '../../../logic/shared/index.ts';
import type { Draft, Problem } from '../../../logic/shared/index.ts';
import { Fields } from '../../../view/shared/index.ts';
import type { Control } from '../logic/shared/index.ts';

export function ControlButton({
  control,
  onRun,
}: {
  readonly control: Control;
  readonly onRun: (payload: unknown) => void;
}) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<Draft>(() => draftOf(control.input));
  const [problems, setProblems] = useState<ReadonlyArray<Problem>>([]);
  if (control.bare)
    return (
      <Button
        type="button"
        variant="secondary"
        size="xs"
        title={control.description}
        onClick={() => onRun({})}
      >
        {control.label}
      </Button>
    );
  return (
    <>
      <Button
        type="button"
        variant="secondary"
        size="xs"
        aria-haspopup="dialog"
        title={control.description}
        onClick={() => setOpen(true)}
      >
        {control.label}…
      </Button>
      <Dialog phone="top" open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogTitle>{control.label}</DialogTitle>
          <DialogDescription className="text-pretty">
            {control.description ??
              'Runs this control on its Fake. What it changes shows in the Fake’s state.'}
          </DialogDescription>
          <form
            onSubmit={(event) => {
              event.preventDefault();
              const built = valueOf(control.input, draft);
              if (built._tag === 'Unbuilt') return setProblems(built.problems);
              setProblems([]);
              onRun(built.value);
              setOpen(false);
            }}
            className="flex flex-col gap-6"
          >
            <Fields
              input={control.input}
              draft={draft}
              problems={problems}
              onDraft={setDraft}
            />
            <DialogActions>
              <DialogClose
                render={<Button type="button" variant="secondary" />}
              >
                Cancel
              </DialogClose>
              <Button type="submit">{control.label}</Button>
            </DialogActions>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
