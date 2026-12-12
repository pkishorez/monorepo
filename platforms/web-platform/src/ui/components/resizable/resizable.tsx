import {
  Group as GroupPrimitive,
  Panel as PanelPrimitive,
  Separator as SeparatorPrimitive,
} from 'react-resizable-panels';
import type {
  GroupProps,
  PanelProps,
  SeparatorProps,
} from 'react-resizable-panels';
import { cn } from '../../foundations/index.ts';
import { GROUP_CLASS, HANDLE_CLASS } from './styles.ts';

export type ResizableProps = Omit<GroupProps, 'className'> & {
  /** For placing it only. Added last. */
  readonly className?: string;
};

export type ResizablePanelProps = PanelProps;

export type ResizableHandleProps = Omit<SeparatorProps, 'className'> & {
  /** For placing it only. Added last. */
  readonly className?: string;
};

/**
 * Panes side by side, or one over another, that a person resizes by
 * dragging the handle between them, or with the arrow keys once it is
 * focused.
 *
 * @example
 * <Resizable orientation="horizontal">
 *   <ResizablePanel id="list" defaultSize={288} minSize={200}>…</ResizablePanel>
 *   <ResizableHandle />
 *   <ResizablePanel id="file">…</ResizablePanel>
 * </Resizable>
 */
export function Resizable({ className, ...props }: ResizableProps) {
  return (
    <GroupPrimitive
      data-slot="resizable"
      {...props}
      className={cn(GROUP_CLASS, className)}
    />
  );
}

/** One pane of a `Resizable`, with its own sizes. */
export function ResizablePanel(props: ResizablePanelProps) {
  return <PanelPrimitive data-slot="resizable-panel" {...props} />;
}

/** The hairline between two panes, and the handle that moves it. */
export function ResizableHandle({ className, ...props }: ResizableHandleProps) {
  return (
    <SeparatorPrimitive
      data-slot="resizable-handle"
      {...props}
      className={cn(HANDLE_CLASS, className)}
    />
  );
}
