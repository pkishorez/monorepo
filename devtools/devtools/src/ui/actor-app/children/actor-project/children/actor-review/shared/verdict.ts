import type { InstanceOf } from '@kestack/kabuki/types';
import type { Verdict } from '../../../../../../../server/rpc/contract/index.js';
import { myReviewOf } from '../../../../../shared/index.js';
import type { ReviewShape } from '../shape.js';
import { changesIn, marksIn, progressIn, readyIn } from './read.js';

type Seen = Pick<InstanceOf<typeof ReviewShape>, 'data' | 'props' | 'model'>;

const VERDICTS: ReadonlyArray<{
  readonly value: Verdict;
  readonly label: string;
  readonly said: string;
  readonly send: string;
}> = [
  {
    value: 'approved',
    label: 'Approve',
    said: 'Agree it can merge.',
    send: 'Approve pull request',
  },
  {
    value: 'changes-requested',
    label: 'Request changes',
    said: 'Must be fixed before merging. Needs a comment.',
    send: 'Request changes',
  },
  {
    value: 'commented',
    label: 'Comment',
    said: 'Feedback without a verdict. Needs a comment.',
    send: 'Send comment',
  },
];

const OWN = 'You can’t approve your own pull request.';

export const mineIn = ({ data }: Pick<Seen, 'data'>) =>
  changesIn(data.files.value).reviewer?.mine ?? false;

export const numberOf = ({ props }: Pick<Seen, 'props'>) =>
  props.source?._tag === 'PullRequest' ? props.source.number : null;

export const sendingOf = (seen: Pick<Seen, 'data' | 'props'>) => {
  const number = numberOf(seen);
  return seen.data.sending.value.filter(
    ({ args }) => args.project === seen.props.project && args.number === number,
  );
};

export const verdictOf = (seen: Seen, now: number) => {
  const changes = changesIn(seen.data.files.value);
  const reviewer = changes.reviewer;
  if (reviewer === null) return null;
  const marks = marksIn(seen.data.marks.value);
  const { total, reviewed } = progressIn(changes.files, marks);
  const { chosen, text, open } = seen.model.verdict;
  const own = reviewer.mine && chosen !== 'commented';
  const sending = sendingOf(seen);
  const pending = sending.some(({ status }) => status === 'pending');
  const failed = sending.findLast(({ status }) => status === 'failed');
  const needsText = chosen !== 'approved' && text.trim() === '';
  return {
    open,
    chosen,
    text,
    title: `Review #${numberOf(seen) ?? ''}`,
    said: `As ${reviewer.account} · ${reviewed} of ${total} files reviewed here`,
    choices: VERDICTS.map((one) => {
      const blocked = reviewer.mine && one.value !== 'commented';
      return { ...one, blocked, said: blocked ? OWN : one.said };
    }),
    finished: `You reviewed all ${total} files.`,
    ready: readyIn(changes, marks),
    pending,
    failed:
      failed === undefined
        ? null
        : (failed.error?.message ?? 'GitHub did not take the review.'),
    failedIds: sending
      .filter(({ status }) => status === 'failed')
      .map(({ id }) => id),
    canSend: !pending && !own && !needsText,
    send: VERDICTS.find(({ value }) => value === chosen)?.send ?? 'Send',
    retry: failed !== undefined,
    textLabel: chosen === 'approved' ? 'optional to approve' : 'needed',
    latest: myReviewOf(reviewer.myReview, now),
  };
};

export type VerdictPanel = NonNullable<ReturnType<typeof verdictOf>>;
