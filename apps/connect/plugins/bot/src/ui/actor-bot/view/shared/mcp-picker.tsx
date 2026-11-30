import type { ReactNode } from 'react';
import { Button } from '@kestack/web-platform/ui/components/button';
import { Checkbox } from '@kestack/web-platform/ui/components/checkbox';
import { DialogActions } from '@kestack/web-platform/ui/components/dialog';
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
  mcpPlaceOf,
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
  readonly above?: ReactNode;
  readonly onSubmit: (mcps: ReadonlyArray<McpPick>) => void;
  readonly onCancel: () => void;
};

function Rows() {
  return (
    <div aria-hidden className="flex flex-col gap-3">
      {[0, 1].map((each) => (
        <div key={each} className="flex items-center gap-3 py-1.5">
          <Skeleton className="size-5 rounded-sm" />
          <Skeleton className="h-3.5 w-40" />
        </div>
      ))}
    </div>
  );
}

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
      className="flex flex-col gap-6"
    >
      {props.above}
      <div className="flex flex-col gap-4">
        {loading && (
          <p
            role="status"
            className="flex items-center gap-2 text-caption text-muted-foreground"
          >
            <Spinner aria-hidden /> Asking for the MCPs your Computers offer…
          </p>
        )}
        {loading && <Rows />}
        {props.unlisted !== null && (
          <p role="alert" className="text-body text-destructive">
            {props.unlisted} You can still chat without MCPs.
          </p>
        )}
        {props.listed && groups.length === 0 && (
          <p className="text-body text-muted-foreground">
            None of your Computers offers an MCP yet. You can still start a
            plain chat.
          </p>
        )}
        {groups.map((group) => (
          <FieldSet key={group.plugin} className="flex flex-col gap-1">
            <FieldLegend className="capitalize">{group.plugin}</FieldLegend>
            <p className="pb-1 text-caption text-pretty text-muted-foreground">
              {group.about}
            </p>
            {group.mcps.map((mcp) => (
              <Label
                key={mcpKey(mcp)}
                className="flex min-h-11 cursor-pointer items-center gap-3 font-normal has-data-disabled:cursor-not-allowed"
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
                        : 'text-body text-muted-foreground wrap-anywhere'
                    }
                  >
                    {mcpPlaceOf(mcp)}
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
      <DialogActions>
        <Button
          type="button"
          variant="secondary"
          disabled={props.busy}
          onClick={props.onCancel}
        >
          Cancel
        </Button>
        <Button type="submit" disabled={props.busy || !props.ready}>
          {props.busy && <Spinner aria-hidden />}
          {props.submit}
        </Button>
      </DialogActions>
    </form>
  );
}
