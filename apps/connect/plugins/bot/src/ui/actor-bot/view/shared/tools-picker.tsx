import type { ReactNode } from 'react';
import { Button } from '@kestack/web-platform/ui/components/button';
import { ListCheck } from '@kestack/web-platform/ui/blocks/list';
import { Checkbox } from '@kestack/web-platform/ui/components/checkbox';
import { DrawerActions } from '@kestack/web-platform/ui/components/drawer';
import {
  FieldLegend,
  FieldSet,
  Label,
} from '@kestack/web-platform/ui/components/field';
import { Skeleton } from '@kestack/web-platform/ui/components/skeleton';
import { Spinner } from '@kestack/web-platform/ui/components/spinner';
import {
  byPlugin,
  isPicked,
  mcpKey,
  picksFrom,
  webFrom,
} from '../../logic/shared/index.ts';
import type { Mcp, McpPick, WebTools } from '../../logic/shared/index.ts';

type Tools = {
  readonly mcps: ReadonlyArray<McpPick>;
  readonly web: WebTools;
};

type ToolsPickerProps = {
  readonly mcps: ReadonlyArray<Mcp>;
  readonly listed: boolean;
  readonly unlisted: string | null;
  readonly picked: ReadonlyArray<McpPick>;
  readonly web: WebTools;
  readonly busy: boolean;
  readonly ready: boolean;
  readonly submit: string;
  readonly above?: ReactNode;
  readonly problem?: string | null;
  readonly onSubmit: (tools: Tools) => void;
};

const WEB = [
  {
    value: 'search',
    label: 'Search the web',
    caption: 'Claude looks things up with a web search.',
  },
  {
    value: 'fetch',
    label: 'Read web pages',
    caption: 'Claude opens a link and reads the page.',
  },
] as const;

function Rows() {
  return (
    <div aria-hidden className="flex flex-col gap-4">
      {[0.55, 0.45].map((width) => (
        <div key={width} className="flex items-center gap-2">
          <Skeleton className="size-5 rounded-sm" />
          <Skeleton className="h-4" style={{ width: `${width * 100}%` }} />
        </div>
      ))}
    </div>
  );
}

const capitalized = (plugin: string) =>
  plugin.slice(0, 1).toUpperCase() + plugin.slice(1);

function Web({
  web,
  busy,
}: {
  readonly web: WebTools;
  readonly busy: boolean;
}) {
  return (
    <FieldSet>
      <FieldLegend>Web</FieldLegend>
      <p className="text-caption text-pretty text-muted-foreground">
        Claude asks you before an MCP changes anything once it has read the web.
      </p>
      {WEB.map((each) => (
        <Label key={each.value}>
          <ListCheck line="label">
            <Checkbox
              name="web"
              value={each.value}
              defaultChecked={web[each.value]}
              disabled={busy}
            />
          </ListCheck>
          <span className="flex min-w-0 flex-col">
            <span>{each.label}</span>
            <span className="text-caption text-pretty text-muted-foreground">
              {each.caption}
            </span>
          </span>
        </Label>
      ))}
    </FieldSet>
  );
}

export function ToolsPicker(props: ToolsPickerProps) {
  const groups = byPlugin(props.mcps);
  const loading = props.ready && !props.listed && props.unlisted === null;
  return (
    <form
      aria-busy={loading || props.busy}
      onSubmit={(event) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        props.onSubmit({
          mcps: picksFrom(props.mcps, form.getAll('mcp').map(String)),
          web: webFrom(form.getAll('web').map(String)),
        });
      }}
      className="flex min-h-0 flex-col gap-6"
    >
      {props.above}
      <div className="flex flex-col gap-6">
        <Web web={props.web} busy={props.busy} />
        {loading && <Rows />}
        {props.unlisted !== null && (
          <p role="alert" className="text-caption text-failed-foreground">
            {props.unlisted} You can still chat without MCPs.
          </p>
        )}
        {props.listed && groups.length === 0 && (
          <p className="text-caption text-pretty text-muted-foreground">
            None of your Computers offers an MCP yet. You can still chat with
            the web, or without tools.
          </p>
        )}
        {groups.map((group) => (
          <FieldSet key={group.plugin}>
            <FieldLegend>{capitalized(group.plugin)}</FieldLegend>
            <p className="text-caption text-pretty text-muted-foreground">
              {group.about}
            </p>
            {group.mcps.map((mcp) => (
              <Label key={mcpKey(mcp)}>
                <ListCheck line="label">
                  <Checkbox
                    name="mcp"
                    value={mcpKey(mcp)}
                    defaultChecked={
                      mcp.available && isPicked(props.picked, mcp)
                    }
                    disabled={!mcp.available || props.busy}
                  />
                </ListCheck>
                <span className="flex min-w-0 flex-col">
                  <span className="wrap-anywhere">
                    {mcp.computerName}{' '}
                    <span className="text-muted-foreground">/</span>{' '}
                    {mcp.instance}
                  </span>
                  {!mcp.available && (
                    <span className="text-caption text-pretty text-muted-foreground">
                      {mcp.why ?? 'Not available right now.'}
                    </span>
                  )}
                </span>
              </Label>
            ))}
          </FieldSet>
        ))}
      </div>
      {props.problem != null && (
        <p role="alert" className="text-caption text-failed-foreground">
          {props.problem}
        </p>
      )}
      <DrawerActions>
        <Button type="submit" disabled={props.busy || !props.ready}>
          {props.busy && <Spinner aria-hidden />}
          {props.submit}
        </Button>
      </DrawerActions>
    </form>
  );
}
