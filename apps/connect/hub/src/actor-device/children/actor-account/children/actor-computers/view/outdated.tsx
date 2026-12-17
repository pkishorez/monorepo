import { ConnectCommand } from '../../../view/shared/index.ts';

export function Outdated() {
  return (
    <section className="flex flex-col gap-3 rounded-card bg-failed-surface p-4">
      <p className="text-body text-pretty">
        This Computer’s Connect is too old to use. Run this on it:
      </p>
      <ConnectCommand />
    </section>
  );
}
