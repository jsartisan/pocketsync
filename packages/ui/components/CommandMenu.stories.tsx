import type { Meta, StoryObj } from '@storybook/react-vite';

import { useState } from 'react';
import { useFilter } from 'react-aria-components';
import {
  IconBolt,
  IconFolder,
  IconMoon,
  IconPhoto,
  IconSearchOff,
  IconSettings,
  IconSparkles,
  IconSun,
  IconUsers,
} from '@tabler/icons-react';

import { Kbd } from './Kbd';
import { Icon } from './Icon';
import { Button } from './Button';
import { Empty, EmptyHeader, EmptyMedia, EmptyTitle } from './Empty';
import {
  CommandMenu,
  CommandMenuItem,
  CommandMenuList,
  CommandMenuSection,
} from './CommandMenu';

const PAGES = [
  { id: 'campaigns', label: 'Campaigns', icon: IconFolder },
  { id: 'executions', label: 'Executions', icon: IconBolt },
  { id: 'outputs', label: 'Outputs', icon: IconPhoto },
  { id: 'team', label: 'Team members', icon: IconUsers },
  { id: 'settings', label: 'Organization settings', icon: IconSettings },
];

const THEMES = [
  { id: 'theme-light', label: 'Light theme', icon: IconSun },
  { id: 'theme-dark', label: 'Dark theme', icon: IconMoon },
];

const SKILLS = [
  'Product on Model',
  'Ghost Mannequin',
  'Background Swap',
  'Lifestyle Scene',
  'Flat Lay Composer',
  'Campaign Banner',
];

const COLLAPSED_SKILL_COUNT = 3;

const meta = {
  title: 'Components/CommandMenu',
  component: CommandMenu,
} satisfies Meta<typeof CommandMenu>;

export default meta;
type Story = StoryObj<typeof CommandMenu>;

function CommandMenuDemo({
  expandableSkills = false,
  initialQuery = '',
}: {
  expandableSkills?: boolean;
  initialQuery?: string;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState(initialQuery);
  const [skillsExpanded, setSkillsExpanded] = useState(false);
  const { contains } = useFilter({ sensitivity: 'base' });

  const handleOpenChange = (open: boolean) => {
    setIsOpen(open);
    if (!open) setQuery(initialQuery);
  };

  const visibleSkills =
    expandableSkills && !skillsExpanded
      ? SKILLS.slice(0, COLLAPSED_SKILL_COUNT)
      : SKILLS;

  return (
    <>
      <Button variant="outline" onPress={() => setIsOpen(true)}>
        Search skills and pages
        <Kbd>⌘K</Kbd>
      </Button>
      <CommandMenu
        isOpen={isOpen}
        onOpenChange={handleOpenChange}
        inputValue={query}
        onInputValueChange={setQuery}
        filter={contains}
        label="Command menu"
        placeholder="Search skills and pages…"
      >
        <CommandMenuList
          label="Results"
          onAction={() => handleOpenChange(false)}
          renderEmptyState={() => (
            <Empty className="py-8">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <Icon icon={IconSearchOff} size="lg" />
                </EmptyMedia>
                <EmptyTitle>No results for “{query}”</EmptyTitle>
              </EmptyHeader>
            </Empty>
          )}
        >
          <CommandMenuSection title="Pages">
            {PAGES.map((page) => (
              <CommandMenuItem
                key={page.id}
                id={page.id}
                textValue={page.label}
                icon={page.icon}
              >
                {page.label}
              </CommandMenuItem>
            ))}
          </CommandMenuSection>
          <CommandMenuSection title="Theme">
            {THEMES.map((theme) => (
              <CommandMenuItem
                key={theme.id}
                id={theme.id}
                textValue={theme.label}
                icon={theme.icon}
              >
                {theme.label}
              </CommandMenuItem>
            ))}
          </CommandMenuSection>
          <CommandMenuSection
            title="Skills"
            onTitlePress={
              expandableSkills
                ? () => setSkillsExpanded((expanded) => !expanded)
                : undefined
            }
            titleExpanded={skillsExpanded}
          >
            {visibleSkills.map((skill) => (
              <CommandMenuItem
                key={skill}
                id={`skill-${skill}`}
                textValue={skill}
                icon={IconSparkles}
              >
                {skill}
              </CommandMenuItem>
            ))}
          </CommandMenuSection>
        </CommandMenuList>
      </CommandMenu>
    </>
  );
}

export const Default: Story = { render: () => <CommandMenuDemo /> };

export const ExpandableSection: Story = {
  render: () => <CommandMenuDemo expandableSkills />,
};

export const NoResults: Story = {
  render: () => <CommandMenuDemo initialQuery="moodboard" />,
};
