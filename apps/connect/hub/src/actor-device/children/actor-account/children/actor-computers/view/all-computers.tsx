import type { Section } from '../logic/shared/index.ts';
import { type CardActing, ComputerCard } from './computer-card.tsx';

export function AllComputers({
  sections,
  ...acting
}: { readonly sections: ReadonlyArray<Section> } & CardActing) {
  return (
    <div className="flex flex-col gap-4">
      {sections.map((section) => (
        <ComputerCard key={section.computer.id} section={section} {...acting} />
      ))}
    </div>
  );
}
