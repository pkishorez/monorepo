import { Label } from '@kestack/web-platform/ui/components/field';
import {
  Radio,
  RadioGroup,
} from '@kestack/web-platform/ui/components/radio-group';
import {
  Tabs,
  TabsList,
  TabsPanel,
  TabsPanels,
  TabsTab,
  type TabsVariant,
} from '@kestack/web-platform/ui/components/tabs';
import { useState, type ReactNode } from 'react';
import { Panel } from '../../../shared/panel/index.ts';

/*
 * Tabs as an app draws them. Most sit in a phone's frame, edge to edge
 * as on a phone, where the content slides out at the screen's edges: a
 * mailbox of three tabs that fit, so the row can be scrubbed, in any of
 * the three looks, picked over it; a project
 * screen with an empty tab; and a row of tabs too many to fit, which
 * scrolls with the swipe. The last is a view switcher, a pill with no
 * panels.
 */

const ACTIVITY = [
  { who: 'Ada', what: 'Moved “Launch plan” to Done', when: '2m' },
  { who: 'Grace', what: 'Commented on “Pricing page”', when: '18m' },
  { who: 'Linus', what: 'Opened “Fix sign-in on Safari”', when: '1h' },
  { who: 'Ada', what: 'Renamed the project', when: '3h' },
  { who: 'Grace', what: 'Added two tasks to “Beta”', when: '5h' },
];

const MEMBERS = [
  { name: 'Ada Lovelace', role: 'Owner' },
  { name: 'Grace Hopper', role: 'Editor' },
  { name: 'Linus Torvalds', role: 'Editor' },
  { name: 'Margaret Hamilton', role: 'Viewer' },
  { name: 'Alan Turing', role: 'Viewer' },
];

function Row({
  title,
  detail,
  end,
}: {
  readonly title: string;
  readonly detail: string;
  readonly end?: string;
}) {
  return (
    <li className="flex items-center justify-between gap-4 py-3">
      <div className="min-w-0">
        <p className="truncate text-label">{title}</p>
        <p className="truncate text-caption text-muted-foreground">{detail}</p>
      </div>
      {end === undefined ? null : (
        <span className="shrink-0 text-caption text-muted-foreground">
          {end}
        </span>
      )}
    </li>
  );
}

function List({ children }: { readonly children: ReactNode }) {
  return <ul className="divide-y divide-border px-4">{children}</ul>;
}

// A phone's screen: what is in it reaches its edges.
function Phone({ children }: { readonly children: ReactNode }) {
  return (
    <div className="mx-auto w-full max-w-sm overflow-hidden rounded-2xl border border-border bg-background">
      {children}
    </div>
  );
}

const MAIL = {
  inbox: [
    { from: 'Ada', subject: 'Launch plan, final draft', when: '9:41' },
    { from: 'Grace', subject: 'Pricing page review', when: '9:12' },
    { from: 'Linus', subject: 'Safari sign-in fix is in', when: 'Yesterday' },
    { from: 'Margaret', subject: 'Offsite agenda', when: 'Mon' },
  ],
  sent: [
    { from: 'To Ada', subject: 'Re: Launch plan, final draft', when: '9:50' },
    { from: 'To the team', subject: 'Notes from Thursday', when: 'Tue' },
    { from: 'To Alan', subject: 'Interview times', when: 'Mon' },
  ],
  drafts: [
    { from: 'To Grace', subject: 'Thoughts on the pricing tiers', when: 'Now' },
    { from: 'To Linus', subject: '(no subject)', when: 'Sun' },
  ],
};

const LOOKS: ReadonlyArray<{ value: TabsVariant; label: string }> = [
  { value: 'line', label: 'Line' },
  { value: 'pill', label: 'Pill' },
  { value: 'highlight', label: 'Highlight' },
];

// The mailbox, in the look picked over it: a line runs edge to edge, and
// a pill or a highlight sits in from the edges, in the middle.
function Mailbox() {
  const [look, setLook] = useState<TabsVariant>('line');
  return (
    <div className="flex w-full flex-col items-center gap-4">
      <RadioGroup<TabsVariant>
        aria-label="Look"
        value={look}
        onValueChange={(value) => value && setLook(value)}
        className="flex-row flex-wrap justify-center gap-x-5 gap-y-2"
      >
        {LOOKS.map((option) => (
          <Label key={option.value} className="cursor-pointer font-normal">
            <Radio value={option.value} />
            {option.label}
          </Label>
        ))}
      </RadioGroup>
      <Phone>
        <Tabs defaultValue="inbox" className="gap-0">
          <div
            className={
              look === 'line' ? undefined : 'flex justify-center px-4 pt-3 pb-1'
            }
          >
            <TabsList aria-label="Mailbox" variant={look}>
              <TabsTab value="inbox">Inbox</TabsTab>
              <TabsTab value="sent">Sent</TabsTab>
              <TabsTab value="drafts">Drafts</TabsTab>
            </TabsList>
          </div>
          <TabsPanels>
            {(['inbox', 'sent', 'drafts'] as const).map((box) => (
              <TabsPanel key={box} value={box}>
                <List>
                  {MAIL[box].map((mail) => (
                    <Row
                      key={mail.subject}
                      title={mail.from}
                      detail={mail.subject}
                      end={mail.when}
                    />
                  ))}
                </List>
              </TabsPanel>
            ))}
          </TabsPanels>
        </Tabs>
      </Phone>
    </div>
  );
}

function Project() {
  return (
    <Phone>
      <Tabs defaultValue="overview" className="gap-0">
        <TabsList aria-label="Project">
          <TabsTab value="overview">Overview</TabsTab>
          <TabsTab value="activity">Activity</TabsTab>
          <TabsTab value="members">Members</TabsTab>
          <TabsTab value="files">Files</TabsTab>
        </TabsList>
        <TabsPanels>
          <TabsPanel value="overview">
            <List>
              <Row title="Website redesign" detail="Due 12 December" />
              <Row
                title="Open tasks"
                detail="Across three milestones"
                end="14"
              />
              <Row
                title="Done this week"
                detail="Up from 6 last week"
                end="9"
              />
              <Row
                title="Members"
                detail="Two editors, three viewers"
                end="5"
              />
              <Row title="Files" detail="None yet" end="0" />
            </List>
          </TabsPanel>
          <TabsPanel value="activity">
            <List>
              {ACTIVITY.map((item) => (
                <Row
                  key={item.what}
                  title={item.who}
                  detail={item.what}
                  end={item.when}
                />
              ))}
            </List>
          </TabsPanel>
          <TabsPanel value="members">
            <List>
              {MEMBERS.map((member) => (
                <Row
                  key={member.name}
                  title={member.name}
                  detail={member.role}
                />
              ))}
            </List>
          </TabsPanel>
          <TabsPanel value="files" />
        </TabsPanels>
      </Tabs>
    </Phone>
  );
}

const TEAMS = [
  { name: 'All', people: 42 },
  { name: 'Design', people: 6 },
  { name: 'Engineering', people: 18 },
  { name: 'Marketing', people: 5 },
  { name: 'Sales', people: 7 },
  { name: 'Support', people: 4 },
  { name: 'Finance', people: 2 },
];

function Teams() {
  return (
    <Phone>
      <Tabs defaultValue="All" className="gap-0">
        <TabsList aria-label="Team">
          {TEAMS.map((team) => (
            <TabsTab key={team.name} value={team.name}>
              {team.name}
            </TabsTab>
          ))}
        </TabsList>
        <TabsPanels>
          {TEAMS.map((team) => (
            <TabsPanel key={team.name} value={team.name}>
              <List>
                <Row
                  title={team.name === 'All' ? 'Everyone' : team.name}
                  detail={`${team.people} people`}
                />
                <Row title="Lead" detail="Grace Hopper" />
                <Row title="Channel" detail={`#${team.name.toLowerCase()}`} />
              </List>
            </TabsPanel>
          ))}
        </TabsPanels>
      </Tabs>
    </Phone>
  );
}

const FEEDS = [
  {
    name: 'For you',
    posts: ['A new way to plan sprints', 'Shipping on Fridays'],
  },
  { name: 'Following', posts: ['Grace shared a talk', 'Linus opened a PR'] },
  {
    name: 'Trending',
    posts: ['Design tokens, explained', 'Why springs feel real'],
  },
  { name: 'Saved', posts: [] },
];

function Feed() {
  return (
    <Phone>
      <Tabs defaultValue="For you" className="gap-0">
        <TabsList aria-label="Feed" variant="highlight" className="px-3 py-2">
          {FEEDS.map((feed) => (
            <TabsTab key={feed.name} value={feed.name}>
              {feed.name}
            </TabsTab>
          ))}
        </TabsList>
        <TabsPanels>
          {FEEDS.map((feed) => (
            <TabsPanel key={feed.name} value={feed.name}>
              {feed.posts.length === 0 ? null : (
                <List>
                  {feed.posts.map((post) => (
                    <Row key={post} title={post} detail={feed.name} />
                  ))}
                </List>
              )}
            </TabsPanel>
          ))}
        </TabsPanels>
      </Tabs>
    </Phone>
  );
}

function Calendar() {
  return (
    <Tabs defaultValue="week">
      <TabsList aria-label="Calendar view" variant="pill">
        <TabsTab value="day">Day</TabsTab>
        <TabsTab value="week">Week</TabsTab>
        <TabsTab value="month">Month</TabsTab>
      </TabsList>
    </Tabs>
  );
}

const EXAMPLES = [
  {
    title: 'Scrub the tabs',
    about:
      'Three tabs that fit, in the look you pick. Press anywhere on the row and the mark comes under your finger; a tap selects that tab. Slide sideways and it follows the whole way, even between two tabs, while the content springs over to the next tab once the mark is past halfway. Let go and it settles on the nearest tab; a flick goes on to the next one.',
    tabs: <Mailbox />,
  },
  {
    title: 'Swipe between tabs',
    about:
      'Swipe the content left or right, or two fingers on a trackpad. The underline follows your finger, and each label lights as it arrives. Files has nothing in it yet.',
    tabs: <Project />,
  },
  {
    title: 'More tabs than fit',
    about:
      'The row of tabs scrolls with your swipe, keeping the tab you are on in the middle.',
    tabs: <Teams />,
  },
  {
    title: 'Highlight',
    about:
      'variant="highlight": a primary pill. Swipe slowly and watch a label split where the pill’s edge crosses it, half in each color.',
    tabs: <Feed />,
  },
  {
    title: 'A view switcher',
    about:
      'variant="pill", with no panels: the pill slides to the pressed tab on the in-out curve, in 250ms.',
    tabs: <Calendar />,
  },
];

/*
 * Each example stands straight in the panel, with its caption under it
 * and a line between it and the next: no card of its own, so a phone is
 * one surface inside one. It stands 24px in from the panel's padding
 * edge, far enough to read as a surface of its own, so it keeps the
 * rounder corners of a phone.
 */
export function Examples() {
  return (
    <Panel>
      <div className="flex flex-col divide-y divide-border">
        {EXAMPLES.map((example) => (
          <section
            key={example.title}
            className="flex min-w-0 flex-col items-center gap-4 p-3 not-first:pt-8 not-last:pb-8"
          >
            {example.tabs}
            <div className="w-full max-w-sm space-y-1">
              <h4 className="text-label">{example.title}</h4>
              <p className="text-caption text-muted-foreground">
                {example.about}
              </p>
            </div>
          </section>
        ))}
      </div>
    </Panel>
  );
}
