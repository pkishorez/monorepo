import {
  Resizable,
  ResizableHandle,
  ResizablePanel,
} from '@kestack/web-platform/ui/components/resizable';
import { Panel } from '../../../shared/panel/index.ts';

export function Panes() {
  return (
    <Panel>
      <Resizable
        orientation="horizontal"
        className="h-56 rounded-xl border border-border"
      >
        <ResizablePanel id="list" defaultSize="35%" minSize="20%">
          <ul className="flex flex-col gap-1 p-3 text-label">
            <li>README.md</li>
            <li>package.json</li>
            <li>src/index.ts</li>
          </ul>
        </ResizablePanel>
        <ResizableHandle />
        <ResizablePanel id="file" minSize="30%">
          <p className="p-3 text-body text-muted-foreground">
            Drag the line, or focus it and press ← or →.
          </p>
        </ResizablePanel>
      </Resizable>
    </Panel>
  );
}
