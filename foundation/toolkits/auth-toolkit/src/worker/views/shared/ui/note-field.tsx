import { useId } from 'react';

const NOTE = 'note';
const NOTE_LENGTH = 80;

export const noteIn = (form: HTMLFormElement) => {
  const written = new FormData(form).get(NOTE);
  return typeof written === 'string' ? written : '';
};

export function NoteField({
  label = 'Note',
  hint,
  written = '',
  disabled = false,
}: {
  label?: string;
  hint: string;
  written?: string;
  disabled?: boolean;
}) {
  const id = useId();
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="text-sm font-medium text-muted-fg">
        {label}
      </label>
      <input
        id={id}
        name={NOTE}
        defaultValue={written}
        maxLength={NOTE_LENGTH}
        disabled={disabled}
        autoComplete="off"
        enterKeyHint="done"
        data-1p-ignore
        data-lpignore="true"
        placeholder="Work laptop"
        aria-describedby={`${id}-hint`}
        className="h-11 rounded-lg bg-surface px-3.5 shadow-[0_0_0_1px_var(--color-line)] outline-none transition-shadow duration-150 placeholder:text-faint hover:shadow-[0_0_0_1px_var(--color-faint)] focus-visible:shadow-[0_0_0_2px_var(--color-ring)] focus-visible:outline-none disabled:text-faint motion-reduce:transition-none"
      />
      <p id={`${id}-hint`} className="text-sm text-faint text-pretty">
        {hint}
      </p>
    </div>
  );
}
