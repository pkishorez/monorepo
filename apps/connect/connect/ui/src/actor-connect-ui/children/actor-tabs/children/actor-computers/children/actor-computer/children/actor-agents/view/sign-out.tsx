import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Drawer,
  DrawerActions,
  DrawerContent,
  DrawerDescription,
  DrawerTitle,
} from '@kestack/web-platform/ui/components/drawer';
import type { AgentSeen } from '../../../../../../../../../../replica/index.ts';

export function SignOut({
  isOpen,
  agent,
  computer,
  onClose,
  onSignOut,
}: {
  readonly isOpen: boolean;
  readonly agent: AgentSeen;
  readonly computer: string;
  readonly onClose: () => void;
  readonly onSignOut: () => void;
}) {
  const isReady = agent.status?._tag === 'Ready';
  return (
    <Drawer
      open={isOpen}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DrawerContent>
        <DrawerTitle>
          {isReady ? `Sign out of ${agent.name}?` : `Remove ${agent.name}?`}
        </DrawerTitle>
        <DrawerDescription>
          Connect stops using it on {computer}. Its chats stay to read, and go
          on once you add this account again.
        </DrawerDescription>
        <DrawerActions>
          <Button variant="destructive" onClick={onSignOut}>
            {isReady ? 'Sign out' : 'Remove'}
          </Button>
        </DrawerActions>
      </DrawerContent>
    </Drawer>
  );
}
