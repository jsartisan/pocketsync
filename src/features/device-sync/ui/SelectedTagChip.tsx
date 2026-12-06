import { Icon } from 'ui/components/Icon';
import { Badge } from 'ui/components/Badge';
import { IconX } from '@tabler/icons-react';
import { Button } from 'ui/components/Button';

export type SelectedTagChipProps = {
  tag: string;
  onRemove: (tag: string) => void;
};

export function SelectedTagChip({ tag, onRemove }: SelectedTagChipProps) {
  const handleRemove = () => onRemove(tag);

  return (
    <Badge variant="secondary" size="lg" className="pr-1">
      {tag}
      <Button variant="ghost" size="icon-xxs" aria-label={`Remove ${tag}`} onPress={handleRemove}>
        <Icon icon={IconX} size="xxs" />
      </Button>
    </Badge>
  );
}
