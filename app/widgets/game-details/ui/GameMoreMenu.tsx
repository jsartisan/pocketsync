import { IconDots, IconTrash } from '@tabler/icons-react';
import { Icon } from 'ui/components/Icon';
import { Button } from 'ui/components/Button';
import { Menu, MenuItem, MenuTrigger } from 'ui/components/Menu';

export type GameMoreMenuProps = {
  isDisabled?: boolean;
  onDelete: () => void;
};

/** The game's less common actions, kept out of the hero. */
export function GameMoreMenu({ isDisabled, onDelete }: GameMoreMenuProps) {
  return (
    <MenuTrigger>
      <Button variant="ghost" size="icon" aria-label="More actions" isDisabled={isDisabled}>
        <Icon icon={IconDots} size="md" />
      </Button>
      <Menu aria-label="Game actions" placement="bottom end">
        <MenuItem
          id="delete"
          textValue="Delete from library"
          className="text-destructive"
          onAction={onDelete}
        >
          <Icon icon={IconTrash} size="sm" />
          Delete from library
        </MenuItem>
      </Menu>
    </MenuTrigger>
  );
}
