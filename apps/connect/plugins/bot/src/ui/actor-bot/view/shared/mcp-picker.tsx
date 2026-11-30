import type { ReactNode } from 'react';
import { Button } from '@kestack/web-platform/ui/components/button';
import { Checkbox } from '@kestack/web-platform/ui/components/checkbox';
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
} from '../../logic/shared/index.ts';
import type { Mcp, McpPick } from '../../logic/shared/index.ts';

type McpPickerProps = {
  readonly mcps: ReadonlyArray<Mcp>;
  readonly listed: boolean;
  readonly unlisted: string | null;
  readonly picked: ReadonlyArray<McpPick>;
  readonly busy: boolean;
  readonly ready: boolean;
  readonly submit: string;
  readonly legend?: string;
  readonly above?: ReactNode;
  readonly problem?: string | null;
  readonly onSubmit: (mcps: ReadonlyArray<McpPick>) => void;
};

function Rows() {
  return (
    <div aria-hidden className="flex flex-col">
      {[0.55, 0.45].map((width) => (
        <div key={width} className="flex h-12 items-center gap-3">
          <Skeleton className="size-5 rounded-sm" />
          <Skeleton className="h-4" style={{ width: `${width * 100}%` }} />
        </div>
      ))}
    </div>
  );
}

const capitalized = (plugin: string) =>
  plugin.slice(0, 1).toUpperCase() + plugin.slice(1);

export function McpPicker(props: McpPickerProps) {
  const groups = byPlugin(props.mcps);
  const loading = props.ready && !props.listed && props.unlisted === null;
  return (
    <form
      aria-busy={loading || props.busy}
      onSubmit={(event) => {
        event.preventDefault();
        const keys = new FormData(event.currentTarget)
          .getAll('mcp')
          .map(String);
        props.onSubmit(picksFrom(props.mcps, keys));
      }}
      className="flex min-h-0 flex-col gap-6"
    >
      {props.above}
      <div className="flex flex-col gap-5">
        {props.legend !== undefined && (
          <p className="text-label">{props.legend}</p>
        )}
        {loading && <Rows />}
        {props.unlisted !== null && (
          <p role="alert" className="text-caption text-failed-foreground">
            {props.unlisted} You can still chat without MCPs.
          </p>
        )}
        {props.listed && groups.length === 0 && (
          <p className="text-caption text-pretty text-muted-foreground">
            None of your Computers offers an MCP yet. You can still have a plain
            chat.
          </p>
        )}
        {groups.map((group) => (
          <FieldSet key={group.plugin} className="flex flex-col gap-0">
            <FieldLegend>{capitalized(group.plugin)}</FieldLegend>
            <p className="pb-1 text-caption text-pretty text-muted-foreground">
              {group.about}
            </p>
            {group.mcps.map((mcp) => (
              <Label
                key={mcpKey(mcp)}
                className="flex min-h-12 cursor-pointer items-center gap-3 py-1.5 font-normal has-data-disabled:cursor-default"
              >
                <Checkbox
                  name="mcp"
                  value={mcpKey(mcp)}
                  defaultChecked={mcp.available && isPicked(props.picked, mcp)}
                  disabled={!mcp.available || props.busy}
                />
                <span className="flex min-w-0 flex-col">
                  <span
                    className={
                      mcp.available
                        ? 'text-body wrap-anywhere'
                        : 'text-body wrap-anywhere text-muted-foreground'
                    }
                  >
                    {mcp.computerName}{' '}
                    <span className="text-muted-foreground">/</span>{' '}
                    <span className="font-mono">{mcp.instance}</span>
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
      <Button
        type="submit"
        disabled={props.busy || !props.ready}
        className="h-11 w-full"
      >
        {props.busy && <Spinner aria-hidden />}
        {props.submit}
      </Button>
    </form>
  );
}
