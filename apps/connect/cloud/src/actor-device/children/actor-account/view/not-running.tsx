import {
  List,
  ListDot,
  ListItem,
  ListText,
  ListTitle,
  ListCaption,
  rowClass,
} from '@kestack/web-platform/ui/blocks/list';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  type Change,
  type PluginTab,
  type Standing,
  standingOf,
} from '../logic/shared/index.ts';
import {
  GlyphTile,
  INSET_ITEM_CLASS,
  INSET_LIST_CLASS,
} from './shared/index.ts';

const HEADLINE = {
  starting: (title: string) => `${title} is getting ready`,
  failed: (title: string) => `${title} ran into a problem`,
  offline: (title: string) => `${title} is on a Computer that’s offline`,
  stopped: (title: string) => `${title} isn’t running`,
} as const satisfies Record<Standing, (title: string) => string>;

const ABOUT = {
  starting: 'Its page opens here as soon as it’s ready.',
  failed: 'Its page opens here once it runs again.',
  offline: 'Its page opens here once that Computer is back online.',
  stopped: 'Start it to open its page here.',
} as const satisfies Record<Standing, string>;

export function NotRunning({
  tab,
  onChange,
  onComputers,
}: {
  readonly tab: PluginTab;
  readonly onChange: (change: Change) => void;
  readonly onComputers: () => void;
}) {
  const standing = standingOf(tab);
  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain pt-[env(safe-area-inset-top)]">
      <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-6 px-[max(1rem,env(safe-area-inset-left))] py-10">
        <div className="flex flex-col items-center gap-4 text-center">
          <GlyphTile
            plugin={tab.plugin}
            title={tab.title}
            local={tab.computer !== null}
            muted
          />
          <div className="flex flex-col gap-1.5">
            <h1 className="text-screen text-balance">
              {HEADLINE[standing](tab.title)}
            </h1>
            <p className="text-body text-pretty text-muted-foreground">
              {ABOUT[standing]}
            </p>
          </div>
        </div>
        <List
          className={INSET_LIST_CLASS}
          aria-label={`Where ${tab.title} runs`}
        >
          {tab.places.map(({ computer, computerName, online, instance }) => (
            <ListItem
              key={`${computer}/${instance.name}`}
              divider="dot"
              className={INSET_ITEM_CLASS}
            >
              <div className={rowClass({ lines: 2, press: false })}>
                <ListDot
                  tone={instance.shown.tone}
                  stale={instance.shown.stale}
                />
                <ListText>
                  <ListTitle>
                    {instance.name === 'default'
                      ? computerName
                      : `${instance.name} on ${computerName}`}
                  </ListTitle>
                  <ListCaption>
                    {online
                      ? instance.shown.line
                      : `Offline · ${instance.shown.line}`}
                  </ListCaption>
                </ListText>
                {online && !instance.running && instance.pending === null && (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() =>
                      onChange({
                        _tag: 'Start',
                        computer,
                        plugin: tab.plugin,
                        name: instance.name,
                      })
                    }
                  >
                    Start
                  </Button>
                )}
              </div>
              {instance.failure !== null && (
                <p
                  role="alert"
                  className="pr-(--gutter) pb-3 pl-[calc(var(--gutter)+20px)] text-caption text-destructive"
                >
                  {instance.failure.reason}
                </p>
              )}
            </ListItem>
          ))}
        </List>
        <Button variant="ghost" className="self-center" onClick={onComputers}>
          Open Computers
        </Button>
      </div>
    </div>
  );
}
