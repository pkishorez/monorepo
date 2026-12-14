import { ConnectCommand } from '../../../view/shared/index.ts';

export function Outdated() {
  return (
    <section className="flex flex-col gap-3 rounded-xl bg-failed-surface p-3 ring-1 ring-failed-border">
      <p className="text-body text-pretty">
        This Computer’s Connect is too old to use. Run this on it:
      </p>
      <ConnectCommand />
    </section>
  );
}
