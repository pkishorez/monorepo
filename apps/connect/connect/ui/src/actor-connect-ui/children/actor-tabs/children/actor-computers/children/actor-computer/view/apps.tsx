import {
  List,
  ListItem,
  ListSection,
  ListText,
  ListTitle,
  rowClass,
} from '@kestack/web-platform/ui/blocks/list';
import { Button } from '@kestack/web-platform/ui/components/button';
import { about } from '../../../../../shared/index.ts';
import type { AddSeen } from '../../../../../shared/index.ts';
import {
  AppGlyph,
  AppIcon,
  SavingRow,
} from '../../../../../view/shared/index.ts';
import { AddRow, AppRow } from './shared/index.ts';
import type { AppHere } from './shared/index.ts';

export function Apps({
  computer,
  computerId,
  isAway,
  apps,
  refused,
  onAdd,
  onOpen,
  onSettings,
  onUpdate,
  onRemove,
}: {
  readonly computer: string;
  readonly computerId: string;
  readonly isAway: boolean;
  readonly apps: ReadonlyArray<AppHere>;
  readonly refused: ReadonlyArray<AddSeen>;
  readonly onAdd: () => void;
  readonly onOpen: (app: string) => void;
  readonly onSettings: (app: string) => void;
  readonly onUpdate: (app: string) => void;
  readonly onRemove: (app: string) => void;
}) {
  return (
    <ListSection title="Apps" className="mt-4">
      <List card settles navigable aria-label={`Apps on ${computer}`}>
        {apps.map((app) => (
          <AppRow
            key={app.id}
            app={app}
            about={about.app(computerId, app.id)}
            computer={computer}
            isAway={isAway}
            onOpen={() => onOpen(app.id)}
            onSettings={() => onSettings(app.id)}
            onUpdate={() => onUpdate(app.id)}
            onRemove={() => onRemove(app.id)}
          />
        ))}
        {refused.map((add) => (
          <ListItem key={add.about} divider="glyph">
            <SavingRow about={add.about} name={add.name}>
              <div className={rowClass({ press: false })}>
                <span className="opacity-50">
                  <AppGlyph icon={add.icon} />
                </span>
                <ListText>
                  <ListTitle>{add.name}</ListTitle>
                </ListText>
              </div>
            </SavingRow>
          </ListItem>
        ))}
        <AddRow key="add" label={`Add an App to ${computer}`} onAdd={onAdd}>
          Add an App
        </AddRow>
      </List>
    </ListSection>
  );
}

export function NoApps({
  computer,
  icons,
  isNext,
  onAdd,
}: {
  readonly computer: string;
  readonly icons: ReadonlyArray<string>;
  readonly isNext: boolean;
  readonly onAdd: () => void;
}) {
  return (
    <section
      aria-label="Its first App"
      className="mt-4 flex flex-col items-center gap-5 rounded-card bg-card px-5 py-8 text-center ring-(length:--hairline) ring-border"
    >
      <span aria-hidden className="flex gap-2 [&_svg]:size-6">
        {icons.slice(0, 3).map((icon) => (
          <span
            key={icon}
            className="grid size-13 place-items-center rounded-card bg-foreground/7"
          >
            <AppIcon icon={icon} />
          </span>
        ))}
      </span>
      <div className="flex flex-col gap-1">
        <h2 className="text-lede font-semibold">Give it something to do</h2>
        <p className="text-label font-normal text-balance text-muted-foreground">
          An App runs on this Computer, and opens from any of your devices.
        </p>
      </div>
      <Button
        variant={isNext ? 'primary' : 'secondary'}
        aria-label={`Add an App to ${computer}`}
        onClick={onAdd}
      >
        Add an App
      </Button>
    </section>
  );
}
