import { useState, type KeyboardEvent } from 'react';
import { ComboBox, type Key } from 'react-aria-components';
import { IconCheck, IconPlus, IconX } from '@tabler/icons-react';
import { Badge } from 'ui/components/Badge';
import { Button } from 'ui/components/Button';
import { Icon } from 'ui/components/Icon';
import { Input } from 'ui/components/Input';
import { ListBox, ListBoxItem } from 'ui/components/ListBox';
import { Popover } from 'ui/components/Popover';

import { normalizeInput } from '@/utils/string.utils';
import { useRomStatsQuery } from '@/entities/rom/hooks/useRomStatsQuery';

const MAX_TAG_LENGTH = 24;

export type TagsEditorProps = {
  tags: string[];
  disabled?: boolean;
  loading?: boolean;
  onChange: (tags: string[]) => void;
};

/** Chips for a ROM's tags, plus an inline field that suggests tags already used in the library. */
export function TagsEditor({ tags, disabled, loading, onChange }: TagsEditorProps) {
  const { stats } = useRomStatsQuery();
  const [draft, setDraft] = useState('');
  const [isAdding, setIsAdding] = useState(false);

  const tagError = draft.length > MAX_TAG_LENGTH ? `Max ${MAX_TAG_LENGTH} characters` : null;
  const query = draft.toLowerCase();
  const suggestions = Object.values(stats.tagStats)
    .map(({ tag }) => tag)
    .filter((tag) => tag.toLowerCase().includes(query) && !tags.includes(tag))
    .map((tag) => ({ id: tag }));

  const close = () => {
    setDraft('');
    setIsAdding(false);
  };

  const handleAdd = () => {
    if (tagError) return;
    const newTag = normalizeInput(draft);
    const exists = tags.some((tag) => tag.toLowerCase() === newTag.toLowerCase());
    if (newTag !== '' && !exists) onChange([...tags, newTag]);
    close();
  };

  // The combobox prevents Enter while its list is open so the key picks a suggestion instead.
  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter' && !event.defaultPrevented) handleAdd();
  };
  const handleSuggestionPicked = (key: Key | null) => {
    if (key !== null) setDraft(String(key));
  };
  const handleRemove = (tag: string) => onChange(tags.filter((t) => t !== tag));
  const handleShowInput = () => setIsAdding(true);

  const removable = !(disabled || loading);

  return (
    <div className="flex flex-col gap-4">
      {tags.length > 0 ? (
        <div className="flex flex-wrap gap-2">
          {tags.map((tag) => (
            <Badge key={tag} variant="secondary" size="lg" className={removable ? 'pr-1.5' : ''}>
              {tag}
              {removable ? (
                <Button
                  variant="ghost"
                  size="icon-xxs"
                  aria-label={`Remove ${tag}`}
                  onPress={() => handleRemove(tag)}
                >
                  <Icon icon={IconX} size="xxs" />
                </Button>
              ) : null}
            </Badge>
          ))}
        </div>
      ) : null}
      {isAdding ? (
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-1">
            <ComboBox
              aria-label="Tag"
              className="min-w-0 flex-1"
              allowsCustomValue
              menuTrigger="focus"
              inputValue={draft}
              onInputChange={setDraft}
              onSelectionChange={handleSuggestionPicked}
              items={suggestions}
              isInvalid={!!tagError}
            >
              <Input autoFocus inputSize="sm" placeholder="Enter tag" onKeyDown={handleKeyDown} />
              <Popover className="w-(--trigger-width)">
                <ListBox className="max-h-60 overflow-y-auto p-1">
                  {(item: { id: string }) => <ListBoxItem>{item.id}</ListBoxItem>}
                </ListBox>
              </Popover>
            </ComboBox>
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label="Add tag"
              isDisabled={!draft.trim() || !!tagError}
              onPress={handleAdd}
            >
              <Icon icon={IconCheck} size="sm" className="text-success" />
            </Button>
            <Button variant="ghost" size="icon-sm" aria-label="Cancel" onPress={close}>
              <Icon icon={IconX} size="sm" />
            </Button>
          </div>
          {tagError ? <p className="text-destructive text-xs">{tagError}</p> : null}
        </div>
      ) : (
        <Button
          variant="secondary"
          size="sm"
          className="self-start"
          isDisabled={disabled}
          isPending={loading}
          onPress={handleShowInput}
        >
          <Icon icon={IconPlus} size="xs" />
          Add tag
        </Button>
      )}
    </div>
  );
}
