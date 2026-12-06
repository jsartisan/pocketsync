import { Icon } from 'ui/components/Icon';
import { IconSearch } from '@tabler/icons-react';
import { SearchField } from 'react-aria-components';
import { InputGroup, InputGroupAddon, InputGroupInput } from 'ui/components/InputGroup';

export type RomSearchFieldProps = {
  value: string;
  placeholder: string;
  onChange: (value: string) => void;
};

export function RomSearchField({ value, placeholder, onChange }: RomSearchFieldProps) {
  return (
    <SearchField
      aria-label={placeholder}
      value={value}
      onChange={onChange}
      className="w-60 max-md:w-auto max-md:min-w-0 max-md:flex-1"
    >
      <InputGroup size="sm">
        <InputGroupAddon align="inline-start">
          <Icon icon={IconSearch} size="xs" />
        </InputGroupAddon>
        <InputGroupInput placeholder={placeholder} />
      </InputGroup>
    </SearchField>
  );
}
