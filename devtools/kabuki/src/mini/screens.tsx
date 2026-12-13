import type { ReactNode } from 'react';
import { ChevronLeftIcon } from 'lucide-react';
import type { StoryDetails } from '@kestack/kabuki/fake/types';
import {
  List,
  ListCaption,
  ListChevron,
  ListDot,
  ListItem,
  ListSection,
  ListText,
  ListTitle,
  ROW_DATA,
  rowClass,
} from '@kestack/web-platform/ui/blocks/list';
import { Button } from '@kestack/web-platform/ui/components/button';
import { Spinner } from '@kestack/web-platform/ui/components/spinner';
import type { Check } from './checks.ts';
import { stepLineOf, titleOf } from './words.ts';

function Bar({
  title,
  caption,
  back,
}: {
  readonly title: string;
  readonly caption: string | null;
  readonly back: { readonly label: string; readonly go: () => void } | null;
}) {
  return (
    <div className="flex min-h-14 shrink-0 items-center gap-1 border-b-(length:--hairline) border-border px-2">
      {back !== null && (
        <Button
          variant="ghost"
          size="icon"
          aria-label={back.label}
          onClick={back.go}
        >
          <ChevronLeftIcon />
        </Button>
      )}
      <div className={back === null ? 'min-w-0 flex-1 px-2' : 'min-w-0 flex-1'}>
        <h2 className="truncate text-control font-medium">{title}</h2>
        {caption !== null && (
          <p className="truncate text-caption text-muted-foreground">
            {caption}
          </p>
        )}
      </div>
    </div>
  );
}

function Foot({ children }: { readonly children: ReactNode }) {
  return (
    <div className="flex shrink-0 gap-2 border-t-(length:--hairline) border-border px-4 pt-3 pb-[max(0.75rem,var(--safe-bottom,0px))]">
      {children}
    </div>
  );
}

const TONE = {
  Running: 'busy',
  Held: 'ready',
  Failed: 'failed',
} as const;

const shortOf = (check: Check | undefined, about: string | null) => {
  if (check?._tag === 'Running') return 'Checking…';
  if (check?._tag === 'Failed') return 'Didn’t hold';
  return about;
};

function Rows({
  stories,
  checks,
  onPick,
}: {
  readonly stories: ReadonlyArray<StoryDetails>;
  readonly checks: Readonly<Record<string, Check>>;
  readonly onPick: (id: string) => void;
}) {
  return (
    <List navigable>
      {stories.map((story) => {
        const check = checks[story.id];
        const caption = shortOf(check, story.about);
        return (
          <ListItem key={story.id} divider={check ? 'dot' : 'text'}>
            <button
              type="button"
              {...ROW_DATA}
              className={rowClass({ lines: caption === null ? 1 : 2 })}
              onClick={() => onPick(story.id)}
            >
              {check !== undefined && (
                <ListDot tone={TONE[check._tag]} line="title" />
              )}
              <ListText>
                <ListTitle>{titleOf(story.name)}</ListTitle>
                {caption !== null && <ListCaption>{caption}</ListCaption>}
              </ListText>
              {story.next > 0 && (
                <span className="shrink-0 text-caption text-muted-foreground tabular-nums">
                  {story.next}
                </span>
              )}
              <ListChevron />
            </button>
          </ListItem>
        );
      })}
    </List>
  );
}

export function Openings({
  openings,
  checks,
  total,
  checking,
  onPick,
  onCheckAll,
  onTurnOff,
}: {
  readonly openings: ReadonlyArray<StoryDetails>;
  readonly checks: Readonly<Record<string, Check>>;
  readonly total: number;
  readonly checking: boolean;
  readonly onPick: (id: string) => void;
  readonly onCheckAll: () => void;
  readonly onTurnOff: () => void;
}) {
  return (
    <>
      <Bar
        title="Stories"
        caption="Fake mode: nothing here reaches your Computers"
        back={null}
      />
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-4">
        <ListSection
          title="How it opens"
          className="mt-3"
          end={
            <Button
              variant="ghost"
              size="sm"
              disabled={checking}
              onClick={onCheckAll}
            >
              Check all {total}
            </Button>
          }
        >
          <Rows stories={openings} checks={checks} onPick={onPick} />
        </ListSection>
      </div>
      <Foot>
        <Button variant="secondary" className="flex-1" onClick={onTurnOff}>
          Turn off fake mode
        </Button>
      </Foot>
    </>
  );
}

function CheckLine({
  check,
  checks,
}: {
  readonly check: Check | undefined;
  readonly checks: boolean;
}) {
  if (check === undefined)
    return (
      <p className="text-body text-muted-foreground">
        {checks
          ? 'Not run yet.'
          : 'It has no check of its own; running it still plays each step.'}
      </p>
    );
  if (check._tag === 'Running')
    return (
      <p className="flex items-center gap-2 text-body text-muted-foreground">
        <Spinner label="Checking" />
        Checking…
      </p>
    );
  if (check._tag === 'Held')
    return (
      <p className="flex items-center gap-2 text-body">
        <ListDot tone="ready" line="body" />
        Held
        <span className="text-muted-foreground tabular-nums">
          · {check.ms} ms
        </span>
      </p>
    );
  return (
    <div className="flex flex-col gap-1">
      <p className="flex items-center gap-2 text-body text-destructive">
        <ListDot tone="failed" line="body" />
        Didn’t hold
        <span className="text-muted-foreground tabular-nums">
          · {check.ms} ms
        </span>
      </p>
      <p className="text-caption text-pretty break-words text-muted-foreground">
        {check.reason}
      </p>
    </div>
  );
}

export function StoryScreen({
  story,
  path,
  next,
  below,
  checks,
  checking,
  onBack,
  onPick,
  onOpen,
  onCheck,
  onCheckAll,
}: {
  readonly story: StoryDetails;
  readonly path: ReadonlyArray<StoryDetails>;
  readonly next: ReadonlyArray<StoryDetails>;
  readonly below: number;
  readonly checks: Readonly<Record<string, Check>>;
  readonly checking: boolean;
  readonly onBack: () => void;
  readonly onPick: (id: string) => void;
  readonly onOpen: () => void;
  readonly onCheck: () => void;
  readonly onCheckAll: () => void;
}) {
  const parent = path.at(-2);
  const lines = story.steps.map(stepLineOf);
  return (
    <>
      <Bar
        title={titleOf(story.name)}
        caption={
          path.length > 1
            ? path
                .slice(0, -1)
                .map((each) => each.name)
                .join(' › ')
            : null
        }
        back={{
          label: `Back to ${parent === undefined ? 'Stories' : titleOf(parent.name)}`,
          go: onBack,
        }}
      />
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-4">
        {story.about !== null && (
          <p className="mt-4 max-w-[65ch] text-body text-pretty">
            {story.about}
          </p>
        )}
        <ListSection title="What happens" className="mt-5">
          {lines.length === 0 ? (
            <p className="text-body text-muted-foreground">
              {parent === undefined
                ? 'Nothing: the app opens on the fake world as it is.'
                : 'Nothing new: it checks the app as the story before it left it.'}
            </p>
          ) : (
            <ol className="flex flex-col gap-3">
              {lines.map((line, index) => (
                <li key={index} className="flex gap-3">
                  <span className="w-4 shrink-0 text-right text-body text-muted-foreground tabular-nums">
                    {index + 1}
                  </span>
                  <span className="flex min-w-0 flex-col">
                    <span className="text-body">{line.text}</span>
                    {line.detail !== null && (
                      <span className="text-caption break-words text-muted-foreground">
                        {line.detail}
                      </span>
                    )}
                  </span>
                </li>
              ))}
            </ol>
          )}
        </ListSection>
        <ListSection title="Check" className="mt-5">
          <CheckLine check={checks[story.id]} checks={story.checks} />
        </ListSection>
        {next.length > 0 && (
          <ListSection
            title="Next"
            className="mt-5"
            end={
              <Button
                variant="ghost"
                size="sm"
                disabled={checking}
                onClick={onCheckAll}
              >
                Check all {below}
              </Button>
            }
          >
            <Rows stories={next} checks={checks} onPick={onPick} />
          </ListSection>
        )}
      </div>
      <Foot>
        <Button className="flex-1" onClick={onOpen}>
          Open
        </Button>
        <Button
          variant="secondary"
          className="flex-1"
          disabled={checking}
          onClick={onCheck}
        >
          Run check
        </Button>
      </Foot>
    </>
  );
}
