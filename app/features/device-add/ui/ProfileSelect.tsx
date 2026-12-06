import type { Key } from 'react-aria-components';
import { Select, SelectItem, SelectSection } from 'ui/components/Select';

import { useDeviceProfilesQuery } from '@/entities/device/hooks/useDeviceProfilesQuery';

import { profileOptions, type ProfileOption } from '../model/profile-options';

export type ProfileSelectProps = {
  value: string;
  onChange: (profileId: string) => void;
};

const renderOption = (option: ProfileOption) => (
  <SelectItem key={option.id} id={option.id} textValue={option.name}>
    {option.name}
  </SelectItem>
);

export function ProfileSelect({ value, onChange }: ProfileSelectProps) {
  const { data: profiles = [] } = useDeviceProfilesQuery();
  const options = profileOptions(profiles);

  const handleChange = (key: Key | null) => onChange(key === null ? '' : String(key));

  const renderItems = () => {
    if (options.kind === 'flat') return options.options.map(renderOption);
    return options.sections.map((section) => (
      <SelectSection key={section.id} id={section.id} title={section.title} items={section.options}>
        {renderOption}
      </SelectSection>
    ));
  };

  return (
    <Select
      label="Device Profile"
      placeholder="Select a Device Profile"
      description="Device profiles optimize how Pocketsync syncs and organizes your games based on your handheld device's operating system."
      value={value || null}
      onChange={handleChange}
    >
      {renderItems()}
    </Select>
  );
}
