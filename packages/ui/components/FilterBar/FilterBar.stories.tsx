import type { Meta, StoryObj } from '@storybook/react-vite';

import { useState } from 'react';
import {
  IconCircleCheck,
  IconCpu,
  IconPhotoSearch,
  IconTextCaption,
  IconWand,
} from '@tabler/icons-react';

import type { AppliedFilter, FilterField, FilterOption } from './types';

import { Icon } from '../Icon';
import { Badge } from '../Badge';
import { toast } from '../Toast';
import { Button } from '../Button';
import { FilterBar } from './FilterBar';
import { DataTableTabs } from '../DataTable';
import { Empty, EmptyHeader, EmptyMedia, EmptyTitle } from '../Empty';

interface Execution {
  id: string;
  prompt: string;
  skill: string;
  status: 'completed' | 'running' | 'failed';
  model: string;
}

interface SavedView {
  label: string;
  value: string;
  filters: AppliedFilter[];
}

const MODELS: FilterOption[] = [
  { id: 'Gemini 2.5 Flash Image', label: 'Gemini 2.5 Flash Image' },
  { id: 'Seedream 4', label: 'Seedream 4' },
  { id: 'Flux Kontext', label: 'Flux Kontext' },
];

const FIELDS: FilterField[] = [
  {
    id: 'status',
    label: 'Status',
    icon: IconCircleCheck,
    editor: 'multiSelect',
    operators: ['is', 'isNot'],
    options: [
      { id: 'completed', label: 'Completed' },
      { id: 'running', label: 'Running' },
      { id: 'failed', label: 'Failed' },
    ],
  },
  {
    id: 'skill',
    label: 'Skill',
    icon: IconWand,
    editor: 'singleSelect',
    operators: ['is', 'isNot'],
    options: [
      { id: 'lifestyle-hero', label: 'Lifestyle Hero' },
      { id: 'packshot-cleanup', label: 'Packshot Cleanup' },
      { id: 'background-swap', label: 'Background Swap' },
    ],
  },
  {
    id: 'model',
    label: 'Model',
    icon: IconCpu,
    editor: 'singleSelect',
    options: MODELS,
    emptyLabel: 'No models match',
  },
  {
    id: 'prompt',
    label: 'Prompt contains',
    icon: IconTextCaption,
    editor: 'text',
    emptyLabel: 'Type a word from the prompt',
  },
];

const EXECUTIONS: Execution[] = [
  {
    id: 'exe_1042',
    prompt: 'Linen jacket on a beach at golden hour',
    skill: 'lifestyle-hero',
    status: 'completed',
    model: 'Gemini 2.5 Flash Image',
  },
  {
    id: 'exe_1041',
    prompt: 'Ceramic mug on a marble counter, soft morning light',
    skill: 'packshot-cleanup',
    status: 'completed',
    model: 'Seedream 4',
  },
  {
    id: 'exe_1040',
    prompt: 'Running shoes mid-stride on a wet city street',
    skill: 'lifestyle-hero',
    status: 'running',
    model: 'Flux Kontext',
  },
  {
    id: 'exe_1039',
    prompt: 'Swap the studio backdrop for a sunlit olive grove',
    skill: 'background-swap',
    status: 'failed',
    model: 'Gemini 2.5 Flash Image',
  },
  {
    id: 'exe_1038',
    prompt: 'Perfume bottle on black glass with a single rim light',
    skill: 'packshot-cleanup',
    status: 'completed',
    model: 'Flux Kontext',
  },
  {
    id: 'exe_1037',
    prompt: 'Linen shirt flat lay on warm sand',
    skill: 'background-swap',
    status: 'running',
    model: 'Seedream 4',
  },
];

const VIEWS: SavedView[] = [
  { label: 'All', value: 'all', filters: [] },
  {
    label: 'In progress',
    value: 'running',
    filters: [{ fieldId: 'status', operator: 'is', values: ['running'] }],
  },
  {
    label: 'Needs attention',
    value: 'failed',
    filters: [{ fieldId: 'status', operator: 'is', values: ['failed'] }],
  },
  {
    label: 'Hero shots',
    value: 'hero',
    filters: [
      { fieldId: 'skill', operator: 'is', values: ['lifestyle-hero'] },
      { fieldId: 'status', operator: 'isNot', values: ['failed'] },
    ],
  },
];

const STATUS_BADGE = {
  completed: 'success',
  running: 'info',
  failed: 'destructive',
} as const;

function matchesFilter(execution: Execution, filter: AppliedFilter) {
  if (!filter.values.length) return true;

  const hit =
    filter.fieldId === 'prompt'
      ? execution.prompt.toLowerCase().includes(filter.values[0].toLowerCase())
      : filter.values.includes(
          execution[filter.fieldId as 'skill' | 'status' | 'model'],
        );
  return filter.operator === 'isNot' ? !hit : hit;
}

function matchView(filters: AppliedFilter[]) {
  const encoded = JSON.stringify(filters);
  return (
    VIEWS.find((view) => JSON.stringify(view.filters) === encoded)?.value ?? ''
  );
}

const meta = {
  title: 'Components/FilterBar',
  component: FilterBar,
  parameters: { layout: 'padded' },
  decorators: [
    (Story) => (
      <div className="mx-auto min-h-[420px] w-full max-w-3xl">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof FilterBar>;

export default meta;
type Story = StoryObj<typeof FilterBar>;

function ExecutionsDemo({
  initialFilters = [],
  views,
}: {
  initialFilters?: AppliedFilter[];
  views?: SavedView[];
}) {
  const [filters, setFilters] = useState(initialFilters);
  const [search, setSearch] = useState('');

  const term = search.trim().toLowerCase();
  const visible = EXECUTIONS.filter(
    (execution) =>
      filters.every((filter) => matchesFilter(execution, filter)) &&
      (!term || execution.prompt.toLowerCase().includes(term)),
  );

  const renderContent = () => {
    if (!visible.length) {
      return (
        <Empty>
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <Icon icon={IconPhotoSearch} size="lg" />
            </EmptyMedia>
            <EmptyTitle>No executions match</EmptyTitle>
          </EmptyHeader>
        </Empty>
      );
    }
    return (
      <ul className="divide-y rounded-lg border">
        {visible.map((execution) => (
          <li
            key={execution.id}
            className="flex items-center justify-between gap-4 px-3 py-2 text-sm"
          >
            <div className="min-w-0">
              <p className="truncate font-medium">{execution.prompt}</p>
              <p className="text-muted-foreground text-xs">
                {execution.id} · {execution.skill} · {execution.model}
              </p>
            </div>
            <Badge variant={STATUS_BADGE[execution.status]}>
              {execution.status}
            </Badge>
          </li>
        ))}
      </ul>
    );
  };

  return (
    <div className="space-y-3">
      {views ? (
        <DataTableTabs
          tabs={views}
          value={matchView(filters)}
          onChange={(value) => {
            const view = views.find((item) => item.value === value);
            if (view) setFilters(view.filters);
          }}
        />
      ) : null}
      <FilterBar
        fields={FIELDS}
        filters={filters}
        onFiltersChange={setFilters}
        onSearchChange={setSearch}
        placeholder="Search prompts or add a filter"
        label="Search and filter executions"
        actions={
          <Button
            variant="outline"
            size="sm"
            onPress={() => toast.success('View saved')}
          >
            Save view
          </Button>
        }
      />
      {renderContent()}
    </div>
  );
}

export const Default: Story = { render: () => <ExecutionsDemo /> };

export const PresetFilters: Story = {
  render: () => (
    <ExecutionsDemo
      initialFilters={[
        { fieldId: 'status', operator: 'is', values: ['completed', 'running'] },
        { fieldId: 'skill', operator: 'isNot', values: ['background-swap'] },
        { fieldId: 'prompt', operator: 'is', values: ['linen'] },
      ]}
    />
  ),
};

export const SavedViews: Story = {
  render: () => (
    <ExecutionsDemo initialFilters={VIEWS[1].filters} views={VIEWS} />
  ),
};
