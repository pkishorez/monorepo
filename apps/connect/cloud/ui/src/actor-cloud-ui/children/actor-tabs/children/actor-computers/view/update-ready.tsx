import type { newVersions } from '../../../shared/index.ts';
import { UpdateRow } from './shared/index.ts';

const CARD_CLASS =
  'mt-3 flex flex-col gap-1 rounded-card bg-muted py-2 pr-2 pl-4';

export function UpdateReady({
  versions: { connect, apps },
  notUpdated,
  onUpdate,
  onUpdateApp,
}: {
  readonly versions: ReturnType<typeof newVersions>;
  readonly notUpdated: { readonly app: string; readonly why: string } | null;
  readonly onUpdate: () => void;
  readonly onUpdateApp: (app: string) => void;
}) {
  const count = apps.length + (connect === null ? 0 : 1);
  if (count === 0) return null;
  return (
    <section aria-label="Updates" className={CARD_CLASS}>
      {count > 1 && (
        <UpdateRow
          title={`${count} updates ready`}
          name="Update everything"
          button="Update everything"
          isMain
          onUpdate={onUpdate}
        />
      )}
      {connect !== null &&
        (count === 1 ? (
          <UpdateRow
            title={`Connect ${connect} is ready`}
            name="Update Connect"
            isMain
            onUpdate={onUpdate}
          />
        ) : (
          <p className="flex min-h-11 items-center text-label tabular-nums">
            Connect {connect}
          </p>
        ))}
      {apps.map(({ id, name, version }) => (
        <UpdateRow
          key={id}
          title={
            count === 1 ? `${name} ${version} is ready` : `${name} ${version}`
          }
          name={`Update ${name}`}
          isMain={count === 1}
          problem={notUpdated?.app === id ? notUpdated.why : null}
          onUpdate={() => onUpdateApp(id)}
        />
      ))}
    </section>
  );
}

export function PageReady({ onReload }: { readonly onReload: () => void }) {
  return (
    <section aria-label="This page" className={CARD_CLASS}>
      <UpdateRow
        title="A newer version of this page is ready"
        name="Reload page"
        button="Reload page"
        isMain
        onUpdate={onReload}
      />
    </section>
  );
}
