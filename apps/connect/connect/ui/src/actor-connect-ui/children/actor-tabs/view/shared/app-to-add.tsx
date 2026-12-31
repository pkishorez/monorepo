import { AppGlyph } from './app-icon.tsx';

export function AppToAdd({
  app: { name, icon, description },
  folder,
  isNew,
  computer,
}: {
  readonly app: {
    readonly name: string;
    readonly icon: string;
    readonly description: string;
  };
  readonly folder: string;
  readonly isNew: boolean;
  readonly computer: string;
}) {
  const facts = [
    { name: isNew ? 'New folder' : 'Folder', value: folder },
    { name: 'Runs on', value: computer },
  ];
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-3">
        <AppGlyph icon={icon} />
        <div className="flex min-w-0 flex-col">
          <p className="text-control font-medium wrap-anywhere">{name}</p>
          <p className="text-label text-pretty wrap-anywhere text-muted-foreground">
            {description}
          </p>
        </div>
      </div>
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-label">
        {facts.map((fact) => (
          <div key={fact.name} className="contents">
            <dt className="text-muted-foreground">{fact.name}</dt>
            <dd className="wrap-anywhere">{fact.value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
