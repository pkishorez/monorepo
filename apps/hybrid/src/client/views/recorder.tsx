import { useEffect, useRef, useState } from 'react';
import { View } from '@kestack/kabuki/react';
import { Router } from '@kestack/kabuki/react/routing';
import { Button } from '@kestack/web-platform/ui/components/button';
import { MicIcon, FlagIcon } from 'lucide-react';
import { Pages, routes, type Action } from '../../pages/index.ts';
import { Card, Hint, Screen, Section } from './shared/index.ts';
import { active, type Marker } from '../../../plugins/audio-recorder/index.ts';
import { timeline } from '../../../plugins/transcription/index.ts';

const time = (ms: number) =>
  new Date(ms).toISOString().slice(ms >= 3600000 ? 11 : 14, 22);
export function RecordingLink() {
  const { route } = Router.useRouter<typeof routes>();
  return route?._tag === 'Recorder' ? null : (
    <Router.Link
      to={routes.Recorder()}
      className="fixed bottom-6 left-1/2 z-50 flex min-h-11 -translate-x-1/2 items-center gap-2 rounded-full bg-foreground px-5 text-background"
    >
      <MicIcon size={16} />
      Return to recorder
    </Router.Link>
  );
}

function Landscape({
  markers,
  mark,
}: {
  markers: readonly Marker[];
  mark?: ((x: number, y: number) => void) | undefined;
}) {
  return (
    <button
      type="button"
      className="block w-full overflow-hidden rounded-xl"
      aria-label="Mark a point on the landscape"
      disabled={!mark}
      onClick={(e) => {
        const box = e.currentTarget.getBoundingClientRect();
        if (!e.detail) mark?.(0.5, 0.5);
        else
          mark?.(
            (e.clientX - box.left) / box.width,
            (e.clientY - box.top) / box.height,
          );
      }}
    >
      <svg viewBox="0 0 640 168" className="w-full" aria-hidden>
        <defs>
          <linearGradient id="sky" x2="0" y2="1">
            <stop stopColor="#9bbec1" />
            <stop offset="1" stopColor="#ffe6b9" />
          </linearGradient>
        </defs>
        <rect width="640" height="168" fill="url(#sky)" />
        <circle cx="468" cy="46" r="24" fill="#fff2cb" />
        <path
          d="M0 93L120 30 206 86 306 46 454 111 640 61V168H0"
          fill="#77918f"
        />
        <path d="M0 55L194 116 358 97 560 58 640 85V168H0" fill="#3b6461" />
        <path d="M0 117Q230 99 640 118V168H0" fill="#9bc5be" />
        <path d="M0 94L289 137 180 168H0M640 109L420 168H640" fill="#224744" />
        {markers.map(({ id, metadata: m }, i) =>
          m &&
          typeof m === 'object' &&
          'x' in m &&
          typeof m.x === 'number' &&
          'y' in m &&
          typeof m.y === 'number' ? (
            <g key={id} transform={`translate(${m.x * 640} ${m.y * 168})`}>
              <circle r="16" fill="#a23d14" stroke="white" strokeWidth={2} />
              <text y={6} textAnchor="middle" fill="white" fontSize="18">
                {i + 1}
              </text>
            </g>
          ) : null,
        )}
      </svg>
    </button>
  );
}

function Meter({ value }: { value: number }) {
  const [levels, set] = useState<number[]>([]);
  useEffect(() => {
    set((before) => [...before.slice(-69), value]);
  }, [value]);
  return (
    <div className="flex h-12 items-center justify-end gap-0.5" aria-hidden>
      {levels.map((n, i) => (
        <span
          key={i}
          className="w-1 rounded-full bg-foreground"
          style={{ height: Math.max(2, 48 * Math.sqrt(n)) }}
        />
      ))}
    </div>
  );
}

export const RecorderView = View.make(
  Pages.RecorderLive,
  ({ root, model, send }) => {
    const {
      selected: r,
      recordings,
      level,
      error,
      failed,
      transcript,
      progress,
    } = model.state;
    const { url, busy } = model;
    const player = useRef<HTMLAudioElement>(null);
    const [at, setAt] = useState(0);
    const [detail, setDetail] = useState('');
    const [confirm, setConfirm] = useState(false);
    const live = r && active(r);
    const recording = r?.state === 'recording';
    const act = (action: typeof Action.Type) => send({ _tag: 'Act', action });
    useEffect(
      () => () => {
        if (url) URL.revokeObjectURL(url);
      },
      [url],
    );
    useEffect(() => {
      setAt(0);
      setDetail('');
      setConfirm(false);
    }, [r?.id]);
    const seek = (ms: number) => {
      setAt(ms);
      if (player.current) {
        player.current.currentTime = ms / 1000;
        void player.current.play();
      } else if (r && !live) send({ _tag: 'Play', id: r.id });
    };
    const markers = r?.markers ?? [];
    const duration = (r?.frames ?? 0) / 16;
    return (
      <Screen title="Audio recorder">
        <div {...root} className="mx-auto max-w-2xl space-y-6">
          <Card className="space-y-4">
            <div className="flex items-center justify-between">
              <strong>
                {r?.state === 'interrupted'
                  ? 'Recovered audio'
                  : live
                    ? recording
                      ? 'Recording'
                      : 'Paused'
                    : r
                      ? 'Saved recording'
                      : 'Ready to record'}
              </strong>
              <span className="font-mono tabular-nums">{time(duration)}</span>
            </div>
            <Landscape
              markers={url ? markers.filter((m) => m.atMs <= at) : markers}
              mark={
                recording
                  ? (x, y) =>
                      act({
                        type: 'mark',
                        label: 'Point ' + (markers.length + 1),
                        metadata: {
                          kind: 'image.tap',
                          image: 'landscape',
                          x,
                          y,
                        },
                      })
                  : undefined
              }
            />
            {live ? (
              <>
                <Meter value={recording ? level : 0} />
                <Hint>Tap the landscape to mark a point while you speak.</Hint>
              </>
            ) : (
              <Hint>
                Audio stays on this device. English transcription downloads a
                model on first use.
              </Hint>
            )}
            {r && !live && url && (
              <audio
                className="w-full"
                controls
                ref={player}
                src={url}
                onLoadedMetadata={(e) => {
                  e.currentTarget.currentTime = at / 1000;
                }}
                onTimeUpdate={(e) => setAt(e.currentTarget.currentTime * 1000)}
              />
            )}
            <div className="flex flex-wrap gap-2">
              {live ? (
                <>
                  <Button
                    disabled={busy || !recording}
                    onClick={() =>
                      act({
                        type: 'mark',
                        label: 'Marker ' + (markers.length + 1),
                        metadata: { kind: 'bookmark' },
                      })
                    }
                  >
                    <FlagIcon />
                    Mark
                  </Button>
                  <Button
                    variant="ghost"
                    disabled={busy}
                    onClick={() =>
                      act({ type: recording ? 'pause' : 'resume' })
                    }
                  >
                    {recording ? 'Pause' : 'Resume'}
                  </Button>
                  <Button disabled={busy} onClick={() => act({ type: 'stop' })}>
                    Stop
                  </Button>
                </>
              ) : (
                <>
                  <Button
                    disabled={busy}
                    onClick={() => act({ type: 'start' })}
                  >
                    <MicIcon />
                    {r ? 'New recording' : 'Record'}
                  </Button>
                  {r && !url && (
                    <Button
                      disabled={busy}
                      variant="ghost"
                      onClick={() => seek(0)}
                    >
                      Load audio
                    </Button>
                  )}
                </>
              )}
            </div>
            {error && <Hint tone="error">{error}</Hint>}
            {url === '' && (
              <Hint tone="error">Could not load the saved audio.</Hint>
            )}
          </Card>
          {r && (
            <Section title="Transcript">
              <Card className="space-y-3">
                {markers.length > 0 && (
                  <div className="relative h-1 rounded-full bg-muted">
                    {markers.map((m) => (
                      <span
                        key={m.id}
                        className="absolute -top-1 h-3 w-0.5 bg-foreground"
                        style={{
                          left:
                            Math.min(
                              100,
                              (m.atMs / Math.max(1, duration)) * 100,
                            ) + '%',
                        }}
                      />
                    ))}
                  </div>
                )}
                <div className="text-body leading-9">
                  {timeline(transcript.words, markers).map((item, index) => {
                    const marker = item._tag === 'Marker';
                    const current =
                      !marker &&
                      !!url &&
                      item.atMs <= at &&
                      at < (item.endMs ?? item.atMs + 300);
                    return (
                      <button
                        key={marker ? item.id : item.atMs + '-' + index}
                        className={`min-h-11 rounded-md px-1 ${marker ? 'bg-muted text-sm' : current ? 'bg-foreground text-background' : 'hover:bg-muted'}`}
                        onClick={() => {
                          setDetail(
                            marker
                              ? time(item.atMs) +
                                  ' · ' +
                                  JSON.stringify(item.metadata)
                              : time(item.atMs) +
                                  (item.endMs === null
                                    ? ''
                                    : ' – ' + time(item.endMs)),
                          );
                          if (!live) seek(item.atMs);
                        }}
                      >
                        {marker
                          ? '⚑ ' + item.label + ' · ' + time(item.atMs)
                          : item.text}
                      </button>
                    );
                  })}
                </div>
                {detail && (
                  <div className="font-mono text-xs break-all">{detail}</div>
                )}
                {failed ? (
                  <>
                    <Hint tone="error">
                      Transcription stopped. Your audio is separate.
                    </Hint>
                    <Button onClick={() => act({ type: 'retry' })}>
                      Retry transcription
                    </Button>
                  </>
                ) : (
                  <Hint>
                    {transcript.frames < r.frames
                      ? progress > 0 && progress < 100
                        ? 'Downloading model file · ' + progress + '%'
                        : 'Transcribing · ' + time(transcript.frames / 16)
                      : live
                        ? 'Listening…'
                        : transcript.words.length
                          ? 'Select a word or marker to jump to its audio.'
                          : 'No speech recognized.'}
                  </Hint>
                )}
              </Card>
            </Section>
          )}
          {!live && recordings.length > 0 && (
            <Section title="On this device">
              <Card>
                {recordings.map((item) => (
                  <button
                    key={item.id}
                    className="flex min-h-11 w-full items-center justify-between text-left"
                    disabled={busy}
                    onClick={() => act({ type: 'open', id: item.id })}
                  >
                    <span>
                      {item.id === r?.id ? '✓ ' : ''}
                      {new Date(item.created).toLocaleString()}
                    </span>
                    <span>{time(item.frames / 16)}</span>
                  </button>
                ))}
                {r && (
                  <div className="mt-3 flex gap-2">
                    {confirm ? (
                      <>
                        <Button
                          variant="ghost"
                          onClick={() => setConfirm(false)}
                        >
                          Cancel
                        </Button>
                        <Button
                          disabled={busy}
                          onClick={() => act({ type: 'remove', id: r.id })}
                        >
                          Delete audio and transcript
                        </Button>
                      </>
                    ) : (
                      <Button variant="ghost" onClick={() => setConfirm(true)}>
                        Delete selected recording
                      </Button>
                    )}
                  </div>
                )}
              </Card>
            </Section>
          )}
        </div>
      </Screen>
    );
  },
);
