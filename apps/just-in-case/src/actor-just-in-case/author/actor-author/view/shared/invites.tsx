import { Button } from '@kestack/web-platform/ui/components/button';

export interface Offered {
  readonly from: string;
  readonly name: string;
  readonly letters: boolean;
  readonly location: boolean;
}

const offerOf = ({ letters, location }: Offered) => {
  if (letters && location) return 'letters and their location';
  return location ? 'their location' : 'letters';
};

export function Invites({
  invites,
  onAccept,
  onDecline,
}: {
  readonly invites: ReadonlyArray<Offered>;
  readonly onAccept: (from: string) => void;
  readonly onDecline: (from: string) => void;
}) {
  return (
    <section aria-label="Invites" className="@container flex flex-col gap-2">
      {invites.map((invite) => (
        <div
          key={invite.from}
          className="flex flex-col gap-3 rounded-lg bg-muted/70 py-3 pr-3 pl-4 @md:flex-row @md:items-center"
        >
          <p className="min-w-0 flex-1 text-body text-pretty">
            <span className="font-medium">{invite.name}</span> wants to share{' '}
            {offerOf(invite)} with you.
          </p>
          <div className="flex shrink-0 items-center gap-1">
            <Button
              variant="quiet"
              size="sm"
              onClick={() => onDecline(invite.from)}
            >
              Decline
            </Button>
            <Button
              variant="surface"
              size="sm"
              onClick={() => onAccept(invite.from)}
            >
              Accept
            </Button>
          </div>
        </div>
      ))}
    </section>
  );
}
