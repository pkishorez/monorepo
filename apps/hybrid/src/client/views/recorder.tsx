import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AnimatePresence,
  motion,
  MotionConfig,
  useSpring,
  useTransform,
  type MotionValue,
} from 'motion/react';
import { View } from '@kestack/kabuki/react';
import { Router } from '@kestack/kabuki/react/routing';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Menu,
  MenuContent,
  MenuItem,
  MenuTrigger,
  MenuSeparator,
} from '@kestack/web-platform/ui/components/menu';
import { MicIcon, ChevronDownIcon, CheckIcon } from 'lucide-react';
import { isActive, Pages, routes, type Action } from '../../pages/index.ts';
import { Screen, Hint } from './shared/index.ts';
import type { Mark, NoteNow } from '@kestack/plugin-voice';
import {
  ARRIVE,
  GLIDE,
  Landscape,
  MarkerList,
  MarkerRow,
  Recordings,
  Swap,
  VoiceBar,
  Words,
  clock,
  interval,
  usePlayback,
  type Phase,
} from './recording/index.ts';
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

const tabs = ['Transcript', 'Markers'] as const;
type Tab = (typeof tabs)[number];
const NONE: readonly Mark[] = [];
const SILENCE: NoteNow['wave'] = { from: 0, peaks: [] };
const NO_WORDS: Pick<NoteNow, 'words' | 'draft'> = { words: [], draft: [] };

function Elapsed({ time }: { time: MotionValue<number> }) {
  return <motion.span>{useTransform(time, clock)}</motion.span>;
}

const Heading = memo(function Heading({
  tab,
  setTab,
  photo,
  setPhoto,
}: {
  tab: Tab;
  setTab: (tab: Tab) => void;
  photo: boolean;
  setPhoto: (photo: boolean) => void;
}) {
  return (
    <header className="mb-3 flex items-center justify-between">
      <h1 className="text-[23px] font-semibold tracking-tight">Valley walk</h1>
      <Menu>
        <MenuTrigger
          render={
            <Button
              variant="secondary"
              className="min-h-11 w-32 rounded-full"
            />
          }
        >
          {tab}
          <ChevronDownIcon size={15} />
        </MenuTrigger>
        <MenuContent>
          {tabs.map((label) => (
            <MenuItem key={label} onSelect={() => setTab(label)}>
              <CheckIcon className={label === tab ? '' : 'invisible'} />
              {label}
            </MenuItem>
          ))}
          <MenuSeparator />
          <MenuItem onSelect={() => setPhoto(!photo)}>
            {photo ? 'Hide landscape' : 'Show landscape'}
          </MenuItem>
        </MenuContent>
      </Menu>
    </header>
  );
});

const Message = memo(function Message({ children }: { children: string }) {
  return (
    <AnimatePresence initial={false}>
      {children && (
        <motion.p
          key={children}
          {...ARRIVE}
          transition={GLIDE}
          className="pointer-events-none absolute inset-x-0 top-4 text-[21px] leading-[1.6] font-medium tracking-[-.015em] text-foreground/40 sm:text-[23px]"
        >
          {children}
        </motion.p>
      )}
    </AnimatePresence>
  );
});

const Light = memo(function Light({
  live,
  recording,
}: {
  live: boolean;
  recording: boolean;
}) {
  return (
    <motion.span
      aria-hidden
      initial={false}
      animate={{
        opacity: live ? 1 : 0.35,
        transform: recording ? 'scale(1)' : 'scale(0.75)',
      }}
      transition={GLIDE}
      className={`size-2 rounded-full transition-colors ${live ? 'bg-destructive' : 'bg-foreground'}`}
    />
  );
});

const Notes = memo(function Notes({
  errors,
  failed,
  hint,
  retry,
}: {
  errors: string;
  failed: boolean;
  hint: string;
  retry: () => void;
}) {
  return (
    <div className="mt-4 text-center">
      {errors && <Hint tone="error">{errors}</Hint>}
      {failed ? (
        <>
          <Hint tone="error">
            Transcription stopped. Audio is saved separately.
          </Hint>
          <Button variant="ghost" onClick={retry}>
            Retry transcription
          </Button>
        </>
      ) : (
        <Hint>{hint}</Hint>
      )}
    </div>
  );
});

export const RecorderView = View.make(
  Pages.RecorderLive,
  ({ root, model, send }) => {
    const { recordings, now, error, url, busy, peaks } = model;
    const r = recordings.find(({ id }) => id === model.selected);
    const shown = now ?? r;
    const wave = now?.wave ?? SILENCE;
    const failed = !!now && now.problem !== null;
    const preparing = now?.preparing ?? null;
    const [selected, setSelected] = useState<string | null>(null);
    const [range, setRange] = useState<number | null>(null);
    const [photo, setPhoto] = useState(true);
    const [tab, setTab] = useState<Tab>('Transcript');
    const [asked, setAsked] = useState<Phase | null>(null);
    const live = !!shown && isActive(shown);
    const recording = shown?.state === 'Recording';
    const duration = shown?.ms ?? 0;
    const marks = r?.marks ?? NONE;
    const words = now?.words;
    const draft = now?.draft;
    const transcript = useMemo(
      () => (words && draft ? { words, draft } : NO_WORDS),
      [words, draft],
    );
    const refused = !busy && !!error;
    const act = useCallback(
      (action: typeof Action.Type) => send({ _tag: 'Act', action }),
      [send],
    );
    const load = useCallback(
      (id: string) => send({ _tag: 'Play', id }),
      [send],
    );
    const playback = usePlayback({
      id: r && !live ? r.id : null,
      url,
      duration,
      load,
    });
    const { time, playing, replaying, seek, pause } = playback;
    const loudness = useSpring(1, { visualDuration: 0.18, bounce: 0 });
    const loud = recording ? (wave.peaks.at(-1) ?? 0) : 0;
    const heardMs = useRef(duration);
    useEffect(() => {
      heardMs.current = duration;
    }, [duration]);
    useEffect(() => {
      loudness.set(1 + Math.min(1, Math.sqrt(loud)) * 0.9);
    }, [loud, loudness]);
    useEffect(() => {
      setSelected(null);
      setRange(null);
    }, [r?.id]);
    useEffect(() => setAsked(null), [shown?.state, refused]);
    const select = useCallback(
      (m: Mark) => {
        setTab('Transcript');
        setSelected((id) => (live && id === m.id ? null : m.id));
        if (!live) seek(m.atMs);
      },
      [live, seek],
    );
    const preview = useCallback((drawing: boolean) => {
      setRange(drawing ? heardMs.current : null);
      if (drawing) setSelected(null);
    }, []);
    const mark = useCallback(() => act({ type: 'bookmark' }), [act]);
    const retry = useCallback(() => send({ _tag: 'Retried' }), [send]);
    const open = useCallback(
      (id: string) => send({ _tag: 'Opened', id }),
      [send],
    );
    const record = useCallback(() => {
      pause();
      setAsked('starting');
      setTab('Transcript');
      act({ type: 'start' });
    }, [act, pause]);
    const finish = useCallback(() => {
      setAsked('saving');
      act({ type: 'stop' });
    }, [act]);
    const phase: Phase =
      asked ??
      (live
        ? recording
          ? 'recording'
          : 'paused'
        : !r
          ? 'ready'
          : url === null
            ? 'saving'
            : 'saved');
    const isHeld = phase === 'paused';
    const hold = useCallback(() => {
      setAsked(isHeld ? 'recording' : 'paused');
      act({ type: isHeld ? 'resume' : 'pause' });
    }, [act, isHeld]);
    const scrub = useCallback((ms: number) => seek(ms, false), [seek]);
    const focused = marks.find((m) => m.id === selected);
    const waiting = !!r && !failed && !model.isWritten;
    const hasWords = transcript.words.length + transcript.draft.length > 0;
    const message = hasWords
      ? ''
      : !r
        ? 'Your words appear here as you speak.'
        : failed
          ? 'The transcript is unavailable.'
          : live
            ? 'Listening…'
            : waiting
              ? 'Finding your words…'
              : 'No speech in this recording.';
    const status =
      phase === 'starting'
        ? 'Starting'
        : phase === 'saving'
          ? 'Saving'
          : phase === 'paused'
            ? 'Paused'
            : waiting && preparing !== null
              ? 'Getting the speech model'
              : live
                ? ''
                : waiting
                  ? 'Transcribing'
                  : shown?.state === 'Interrupted'
                    ? 'Recovered'
                    : '';
    return (
      <Screen title="Audio recorder">
        <MotionConfig reducedMotion="user">
          <div {...root} className="mx-auto max-w-2xl space-y-6">
            <div>
              <Heading
                tab={tab}
                setTab={setTab}
                photo={photo}
                setPhoto={setPhoto}
              />
              {photo && (
                <Landscape
                  key={r?.id ?? 'new'}
                  markers={marks}
                  recording={recording}
                  time={time}
                  replaying={replaying}
                  selected={selected}
                  act={act}
                  select={select}
                  preview={preview}
                />
              )}
              <MarkerRow
                marks={marks}
                select={select}
                selected={selected}
                recording={recording}
                mark={mark}
                hint={
                  recording && photo
                    ? 'Draw or tap on the picture as you talk.'
                    : live
                      ? 'Mark a moment as you talk.'
                      : r
                        ? 'No markers in this recording.'
                        : 'Draw on the picture while you record.'
                }
              />
              <div className="flex h-8 items-center justify-between text-[13px] text-muted-foreground tabular-nums">
                <Swap name={focused ? interval(focused) : status || tab} />
                <span className="flex h-8 items-center gap-2 rounded-full bg-foreground/5 px-3 font-medium text-foreground">
                  <Light live={live} recording={phase === 'recording'} />
                  <span>
                    {live ? clock(duration) : <Elapsed time={time} />}
                    {!live && r && (
                      <span className="text-muted-foreground">
                        {' / ' + clock(duration)}
                      </span>
                    )}
                  </span>
                </span>
              </div>
              {tab === 'Transcript' ? (
                <div className="relative">
                  <Words
                    key={r?.id ?? 'new'}
                    transcript={transcript}
                    markers={marks}
                    selected={selected}
                    range={range}
                    time={time}
                    replaying={replaying}
                    live={live}
                    hearing={recording}
                    loudness={loudness}
                    seek={seek}
                  />
                  <Message>{message}</Message>
                </div>
              ) : (
                <MarkerList marks={marks} select={select} />
              )}
              <div className="mt-3">
                <VoiceBar
                  phase={phase}
                  transcribing={waiting}
                  time={time}
                  duration={duration}
                  wave={wave}
                  peaks={peaks}
                  markers={marks}
                  selected={selected}
                  playing={playing}
                  seek={scrub}
                  play={playback.toggle}
                  hold={hold}
                  record={record}
                  finish={finish}
                />
                {url && <audio src={url} {...playback.audio} />}
              </div>
              <Notes
                errors={[error, playback.error].filter(Boolean).join(' ')}
                failed={failed}
                retry={retry}
                hint={
                  live
                    ? 'Your recording stays on this device.'
                    : r
                      ? 'Tap a word or marker to play from that moment.'
                      : 'On-device English transcription'
                }
              />
            </div>
            {!live && recordings.length > 0 && (
              <Recordings
                recordings={recordings}
                shown={r?.id ?? null}
                busy={busy}
                open={open}
                act={act}
              />
            )}
          </div>
        </MotionConfig>
      </Screen>
    );
  },
);
