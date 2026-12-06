import type { ReactNode } from 'react';
import { Checkbox } from 'ui/components/Checkbox';

export type SyncOptionCheckboxProps = {
  label: string;
  description: ReactNode;
  isSelected: boolean;
  onChange: (isSelected: boolean) => void;
};

export function SyncOptionCheckbox({
  label,
  description,
  isSelected,
  onChange,
}: SyncOptionCheckboxProps) {
  return (
    <Checkbox isSelected={isSelected} onChange={onChange} className="items-start">
      <span className="flex flex-col gap-1">
        <span className="leading-tight">{label}</span>
        <span className="text-muted-foreground text-xs leading-snug font-normal">
          {description}
        </span>
      </span>
    </Checkbox>
  );
}
