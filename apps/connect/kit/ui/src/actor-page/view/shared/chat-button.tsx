import { useContext } from 'react';
import { MessageCircleIcon } from 'lucide-react';
import { Button } from '@kestack/web-platform/ui/components/button';
import { PageContext } from './page-context.js';

export function ChatButton() {
  const { chat } = useContext(PageContext);
  if (chat === null) return null;
  return (
    <Button
      variant="ghost"
      size="icon"
      aria-label={chat.label}
      aria-haspopup="dialog"
      onClick={chat.open}
    >
      <MessageCircleIcon aria-hidden />
    </Button>
  );
}
