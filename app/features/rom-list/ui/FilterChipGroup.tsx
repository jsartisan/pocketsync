import type { Key, Selection } from 'react-aria-components';
import { ToggleButtonGroup, ToggleButtonGroupItem } from 'ui/components/ToggleButtonGroup';

type Option<T extends string> = { id: T; label: string };

const CHIP = 'ring-border selected:bg-foreground selected:text-background ring-1 ring-inset';

export type FilterChipGroupProps<T extends string> = {
  label: string;
  options: Option<T>[];
  value: T[];
  onChange: (value: T[]) => void;
};

/** One filter as a wrapping row of chips that each turn a value on or off. */
export function FilterChipGroup<T extends string>({
  label,
  options,
  value,
  onChange,
}: FilterChipGroupProps<T>) {
  if (options.length === 0) return null;
  const handleChange = (keys: Selection) => {
    if (keys === 'all') return;
    onChange([...keys].map((key: Key) => String(key) as T));
  };
  return (
    <section className="flex flex-col gap-2">
      <h3 className="text-muted-foreground text-xs font-medium">{label}</h3>
      <ToggleButtonGroup
        aria-label={label}
        selectionMode="multiple"
        selectedKeys={value}
        onSelectionChange={handleChange}
        size="sm"
        className="w-full flex-wrap gap-1.5"
      >
        {options.map((option) => (
          <ToggleButtonGroupItem key={option.id} id={option.id} className={CHIP}>
            {option.label}
          </ToggleButtonGroupItem>
        ))}
      </ToggleButtonGroup>
    </section>
  );
}
