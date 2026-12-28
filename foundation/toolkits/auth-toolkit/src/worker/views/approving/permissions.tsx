import { Check } from 'lucide-react';
import type { AskedScope } from '../../pages/api/index.ts';
import { cx } from '../shared/ui/index.ts';

const WHO_YOU_ARE = ['openid', 'profile', 'email'];

export function Permissions({
  app,
  scopes,
  refused,
  disabled,
  onTick,
}: {
  app: string;
  scopes: ReadonlyArray<AskedScope>;
  refused: ReadonlyArray<string>;
  disabled: boolean;
  onTick: (name: string, allowed: boolean) => void;
}) {
  const always = [
    'See your name and email address',
    ...scopes
      .filter(({ name, optional }) => !optional && !WHO_YOU_ARE.includes(name))
      .map(({ description }) => description),
  ];
  const chosen = scopes.filter(({ optional }) => optional);
  return (
    <fieldset disabled={disabled} className="flex flex-col gap-1.5">
      <legend className="mb-2 text-sm font-medium text-muted-fg">
        {app} will be able to
      </legend>
      {chosen.map(({ name, description }) => {
        const allowed = !refused.includes(name);
        return (
          <label
            key={name}
            className="flex min-h-[52px] cursor-pointer items-center gap-3 rounded-xl bg-surface px-3.5 py-2.5 shadow-[0_0_0_1px_var(--color-line)] transition-[background-color] duration-150 hover:bg-hover in-disabled:cursor-default in-disabled:text-muted-fg in-disabled:hover:bg-surface has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ring motion-reduce:transition-none"
          >
            <input
              type="checkbox"
              name="permission"
              value={name}
              checked={allowed}
              onChange={(event) => onTick(name, event.target.checked)}
              className="sr-only"
            />
            <span
              aria-hidden="true"
              className={cx(
                'grid size-5 shrink-0 place-items-center rounded-md transition-colors duration-150 motion-reduce:transition-none',
                allowed
                  ? 'bg-accent text-accent-fg in-disabled:bg-muted in-disabled:text-muted-fg'
                  : 'shadow-[inset_0_0_0_1.5px_var(--color-faint)]',
              )}
            >
              {allowed ? <Check className="size-3.5" strokeWidth={3} /> : null}
            </span>
            <span className="min-w-0 break-words">{description}</span>
          </label>
        );
      })}
      <ul className={cx('flex flex-col gap-2', chosen.length > 0 && 'mt-2')}>
        {always.map((description) => (
          <li key={description} className="flex gap-2.5">
            <Check
              aria-hidden="true"
              className="mt-[3px] size-4 shrink-0 text-success"
            />
            <span className="min-w-0 break-words">{description}</span>
          </li>
        ))}
      </ul>
    </fieldset>
  );
}
