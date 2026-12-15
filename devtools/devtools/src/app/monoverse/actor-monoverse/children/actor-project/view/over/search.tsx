import {
  Dialog,
  DialogBar,
  DialogClose,
  DialogContent,
  DialogTitle,
} from '@kestack/web-platform/ui/components/dialog';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Input,
  InputClear,
  InputGroup,
} from '@kestack/web-platform/ui/components/input';
import {
  List,
  ListCaption,
  ListItem,
  ListText,
  ListTitle,
  rowClass,
} from '@kestack/web-platform/ui/blocks/list';

import { parentOf } from '../../../../../server/rpc/contract/index.js';
import { searchTree, type FolderTree } from '../../logic/shared/index.js';
import { NodeIcon } from '../shared/index.js';

export function Search({
  tree,
  query,
  onSearch,
  onPick,
  onClose,
}: {
  readonly tree: FolderTree;
  readonly query: string;
  readonly onSearch: (query: string) => void;
  readonly onPick: (path: string) => void;
  readonly onClose: () => void;
}) {
  const found = searchTree(tree, query);
  return (
    <Dialog open phone="top" onOpenChange={(open) => open || onClose()}>
      <DialogContent>
        <DialogBar>
          <DialogTitle>Search</DialogTitle>
          <DialogClose render={<Button variant="secondary">Close</Button>} />
        </DialogBar>
        <InputGroup>
          <Input
            aria-label="Search files, folders and packages"
            placeholder="File, folder or package"
            value={query}
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
            onChange={(event) => onSearch(event.target.value)}
            onKeyDown={(event) => {
              const first = found[0];
              if (event.key !== 'Enter' || first === undefined) return;
              event.preventDefault();
              onPick(first.path);
            }}
          />
          <InputClear onClick={() => onSearch('')} />
        </InputGroup>
        {found.length === 0 ? (
          <p className="py-8 text-center text-body text-pretty text-muted-foreground">
            {query.trim() === ''
              ? 'Type part of a name or a path.'
              : `Nothing is called “${query.trim()}”.`}
          </p>
        ) : (
          <div className="-mx-4 max-h-80 min-h-0 overflow-y-auto overscroll-contain px-4">
            <List aria-label="Found" navigable>
              {found.map((node) => (
                <ListItem key={node.path}>
                  <button
                    type="button"
                    data-list-row=""
                    className={rowClass({ lines: 2 })}
                    onClick={() => onPick(node.path)}
                  >
                    <NodeIcon kind={node.kind} />
                    <ListText>
                      <ListTitle>{node.label ?? node.name}</ListTitle>
                      <ListCaption>{parentOf(node.path) || '/'}</ListCaption>
                    </ListText>
                  </button>
                </ListItem>
              ))}
            </List>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
