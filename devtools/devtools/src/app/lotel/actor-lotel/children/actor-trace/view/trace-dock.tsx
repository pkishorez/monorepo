import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDownIcon } from 'lucide-react';

import { Button } from '@kestack/web-platform/ui-deprecated/components/button';
import { scrollbarStyles } from '@kestack/web-platform/ui-deprecated/components/scroll-styles';
import { cn } from '@kestack/web-platform/ui-deprecated/components/utils';

import type { TraceGroup, TraceLayout } from '../../../logic/shared/index.js';
import { collectSpans, formatDuration } from '../logic/shared/index.js';
import type {
  OtelEvent,
  OtelSpan,
} from '../../../../services/telemetry/contract/index.js';
import { Narrative } from './narrative/narrative-view.js';
import {
  LogSpanDetail,
  SpanDetail,
} from './span-inspection/span-inspection.js';
import { StatusDot } from './status/status-dot.js';
import { Gantt } from './waterfall/waterfall-view.js';

export type TraceDockSettings = {
  open: boolean;
  height: number;
  sidebarWidth: number;
  nameColWidth: number;
  sidebarOpen: boolean;
  selectedSpanId: string | null;
};

interface TraceDockProps {
  trace: TraceGroup;
  settings: TraceDockSettings;
  onSettingsChange: (next: TraceDockSettings) => void;
  onClose: () => void;
  showHeader?: boolean;
  responsiveSidebar?: boolean;
  view?: TraceLayout['view'];
}

export function TraceDock({
  trace,
  settings,
  onSettingsChange,
  onClose,
  showHeader = true,
  responsiveSidebar = false,
  view = 'waterfall',
}: TraceDockProps) {
  const orderedSpans = useMemo(() => collectSpans(trace.roots), [trace.roots]);
  const [selectedLog, setSelectedLog] = useState<{
    readonly span: OtelSpan;
    readonly event: OtelEvent;
  } | null>(null);
  const [hoveredLog, setHoveredLog] = useState<OtelEvent | null>(null);
  const [focusWaterfallPath, setFocusWaterfallPath] = useState(false);
  const selectedSpan = useMemo(() => {
    if (!settings.sidebarOpen) return null;
    if (orderedSpans.length === 0) return null;
    const byId = settings.selectedSpanId
      ? orderedSpans.find((s) => s.spanId === settings.selectedSpanId)
      : null;
    return byId ?? orderedSpans[0] ?? null;
  }, [orderedSpans, settings.selectedSpanId, settings.sidebarOpen]);

  const widthRef = useRef(settings.sidebarWidth);
  widthRef.current = settings.sidebarWidth;

  useEffect(() => {
    setSelectedLog(null);
    setHoveredLog(null);
  }, [trace.traceId, view]);

  const onSidebarDividerMouseDown = useCallback(
    (e: React.MouseEvent) => {
      e.preventDefault();
      const startX = e.clientX;
      const startW = widthRef.current;

      function onMouseMove(ev: MouseEvent) {
        const next = Math.max(240, startW + startX - ev.clientX);
        widthRef.current = next;
        onSettingsChange({ ...settings, sidebarWidth: next });
      }

      function onMouseUp() {
        document.removeEventListener('mousemove', onMouseMove);
        document.removeEventListener('mouseup', onMouseUp);
      }

      document.addEventListener('mousemove', onMouseMove);
      document.addEventListener('mouseup', onMouseUp);
    },
    [onSettingsChange, settings],
  );

  function handleSpanClick(span: OtelSpan) {
    setSelectedLog(null);
    setHoveredLog(null);
    onSettingsChange({
      ...settings,
      sidebarOpen: true,
      selectedSpanId: span.spanId,
    });
  }

  function closeSidebar() {
    onSettingsChange({ ...settings, sidebarOpen: false });
  }

  function selectLog(span: OtelSpan, event: OtelEvent) {
    setSelectedLog({ span, event });
    setHoveredLog(null);
    onSettingsChange({
      ...settings,
      sidebarOpen: true,
      selectedSpanId: span.spanId,
    });
  }

  return (
    <div
      className={cn(
        'flex h-full flex-col overflow-hidden',
        showHeader && 'rounded-lg border border-border',
      )}
    >
      {showHeader && (
        <div className="flex shrink-0 items-center gap-3 border-b border-border px-4 py-2.5">
          <StatusDot status={trace.status} />
          <span className="flex-1 truncate font-mono text-sm font-medium">
            {trace.name}
          </span>
          <span className="shrink-0 text-xs text-muted-foreground">
            {trace.spanCount} span{trace.spanCount !== 1 ? 's' : ''} ·{' '}
            {formatDuration(trace.duration)}
          </span>
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={onClose}
            className="shrink-0"
          >
            <ChevronDownIcon className="size-4" />
            <span className="sr-only">Collapse</span>
          </Button>
        </div>
      )}

      <div
        className={cn(
          'flex min-h-0 flex-1 overflow-hidden',
          responsiveSidebar && 'max-[900px]:flex-col',
        )}
      >
        <div className={cn('min-w-0 flex-1 overflow-y-auto', scrollbarStyles)}>
          {view === 'waterfall' ? (
            <Gantt
              trace={trace}
              selectedSpanId={selectedSpan?.spanId ?? null}
              onSpanClick={handleSpanClick}
              focusPath={focusWaterfallPath}
              onFocusPathChange={setFocusWaterfallPath}
              selectedLog={selectedLog?.event ?? null}
              hoveredLog={hoveredLog}
              onLogClick={selectLog}
              onLogHover={setHoveredLog}
              nameColWidth={settings.nameColWidth}
              onNameColWidthChange={(next) =>
                onSettingsChange({ ...settings, nameColWidth: next })
              }
            />
          ) : (
            <Narrative
              trace={trace}
              selectedSpanId={selectedSpan?.spanId ?? null}
              onSpanClick={handleSpanClick}
              selectedLog={selectedLog?.event ?? null}
              onLogClick={selectLog}
            />
          )}
        </div>
        {selectedSpan && (
          <>
            <div
              className={cn(
                'w-1 shrink-0 cursor-col-resize bg-border transition-colors hover:bg-primary/20',
                responsiveSidebar && 'max-[900px]:hidden',
              )}
              onMouseDown={onSidebarDividerMouseDown}
            />
            <div
              style={{ width: settings.sidebarWidth }}
              className={cn(
                'shrink-0 overflow-hidden',
                responsiveSidebar &&
                  'max-[900px]:max-h-[45%] max-[900px]:w-full! max-[900px]:border-t',
              )}
            >
              <div className={cn('h-full overflow-y-auto', scrollbarStyles)}>
                {selectedLog ? (
                  <LogSpanDetail
                    event={selectedLog.event}
                    span={selectedLog.span}
                    traceStart={trace.startTime}
                  />
                ) : (
                  <SpanDetail
                    span={selectedSpan}
                    traceStart={trace.startTime}
                    onClose={closeSidebar}
                  />
                )}
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
