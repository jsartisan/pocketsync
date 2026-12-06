import type { Meta, StoryObj } from '@storybook/react-vite';

import { useState } from 'react';
import { IconDots, IconSearch, IconUsers } from '@tabler/icons-react';

import { Icon } from './Icon';
import { Badge } from './Badge';
import { Avatar } from './Avatar';
import { Button } from './Button';
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from './Empty';
import {
  DataTable,
  DataTableBody,
  DataTableBulkActions,
  DataTableCell,
  DataTableCheckbox,
  DataTableContent,
  DataTableEmpty,
  DataTableHead,
  DataTableHeader,
  DataTablePagination,
  DataTableRow,
  DataTableSearch,
  DataTableTabs,
  DataTableToolbar,
} from './DataTable';

interface Member {
  id: string;
  name: string;
  email: string;
  role: 'Owner' | 'Admin' | 'Member';
  status: 'active' | 'invited';
  executions: number;
}

const MEMBERS: Member[] = [
  {
    id: 'm1',
    name: 'Maya Chen',
    email: 'maya.chen@example.com',
    role: 'Owner',
    status: 'active',
    executions: 1482,
  },
  {
    id: 'm2',
    name: 'Jonas Weber',
    email: 'jonas.weber@example.com',
    role: 'Admin',
    status: 'active',
    executions: 936,
  },
  {
    id: 'm3',
    name: 'Priya Nair',
    email: 'priya.nair@example.com',
    role: 'Member',
    status: 'active',
    executions: 412,
  },
  {
    id: 'm4',
    name: 'Tomás Rivera',
    email: 'tomas.rivera@example.com',
    role: 'Member',
    status: 'invited',
    executions: 0,
  },
  {
    id: 'm5',
    name: 'Elin Sandberg',
    email: 'elin.sandberg@example.com',
    role: 'Member',
    status: 'active',
    executions: 87,
  },
];

const STATUS_TABS = [
  { label: 'All', value: 'all', count: MEMBERS.length },
  {
    label: 'Active',
    value: 'active',
    count: MEMBERS.filter((member) => member.status === 'active').length,
  },
  {
    label: 'Invited',
    value: 'invited',
    count: MEMBERS.filter((member) => member.status === 'invited').length,
  },
];

function MemberCells({ member }: { member: Member }) {
  return (
    <>
      <DataTableCell>
        <div className="flex items-center gap-3 py-1">
          <Avatar name={member.name} size="sm" />
          <div className="flex flex-col">
            <span className="font-medium">{member.name}</span>
            <span className="text-muted-foreground text-xs">
              {member.email}
            </span>
          </div>
        </div>
      </DataTableCell>
      <DataTableCell>{member.role}</DataTableCell>
      <DataTableCell>
        <Badge variant={member.status === 'active' ? 'success' : 'outline'}>
          {member.status === 'active' ? 'Active' : 'Invited'}
        </Badge>
      </DataTableCell>
      <DataTableCell className="tabular-nums">
        {member.executions.toLocaleString('en-US')}
      </DataTableCell>
      <DataTableCell className="text-right">
        <Button
          variant="ghost"
          size="icon-xs"
          aria-label={`Actions for ${member.name}`}
        >
          <IconDots />
        </Button>
      </DataTableCell>
    </>
  );
}

function MemberColumns() {
  return (
    <>
      <DataTableHead>Member</DataTableHead>
      <DataTableHead>Role</DataTableHead>
      <DataTableHead>Status</DataTableHead>
      <DataTableHead>Executions</DataTableHead>
      <DataTableHead className="text-right">Actions</DataTableHead>
    </>
  );
}

const meta = {
  title: 'Components/DataTable',
  component: DataTable,
  parameters: { layout: 'padded' },
} satisfies Meta<typeof DataTable>;

export default meta;
type Story = StoryObj<typeof DataTable>;

export const Populated: Story = {
  render: () => (
    <DataTable>
      <DataTableContent>
        <DataTableHeader>
          <DataTableRow className="hover:bg-transparent">
            <MemberColumns />
          </DataTableRow>
        </DataTableHeader>
        <DataTableBody>
          {MEMBERS.map((member) => (
            <DataTableRow key={member.id}>
              <MemberCells member={member} />
            </DataTableRow>
          ))}
        </DataTableBody>
      </DataTableContent>
    </DataTable>
  ),
};

function SelectableTable() {
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const allSelected = selectedIds.length === MEMBERS.length;

  const toggleAll = () =>
    setSelectedIds(allSelected ? [] : MEMBERS.map((member) => member.id));

  const toggleSelect = (id: string) =>
    setSelectedIds((current) =>
      current.includes(id)
        ? current.filter((item) => item !== id)
        : [...current, id],
    );

  return (
    <DataTable>
      {selectedIds.length > 0 && (
        <DataTableBulkActions
          selectedCount={selectedIds.length}
          allSelected={allSelected}
          onToggleAll={toggleAll}
        >
          <Button variant="outline" size="xs">
            Change team
          </Button>
          <Button
            variant="outline"
            size="xs"
            onPress={() => setSelectedIds([])}
          >
            Remove
          </Button>
        </DataTableBulkActions>
      )}
      <DataTableContent>
        {selectedIds.length === 0 && (
          <DataTableHeader>
            <DataTableRow className="hover:bg-transparent">
              <DataTableHead className="w-12">
                <DataTableCheckbox
                  checked={allSelected}
                  onChange={toggleAll}
                  aria-label="Select all members"
                />
              </DataTableHead>
              <MemberColumns />
            </DataTableRow>
          </DataTableHeader>
        )}
        <DataTableBody>
          {MEMBERS.map((member) => (
            <DataTableRow key={member.id}>
              <DataTableCell className="w-12">
                <DataTableCheckbox
                  checked={selectedIds.includes(member.id)}
                  onChange={() => toggleSelect(member.id)}
                  aria-label={`Select ${member.name}`}
                />
              </DataTableCell>
              <MemberCells member={member} />
            </DataTableRow>
          ))}
        </DataTableBody>
      </DataTableContent>
    </DataTable>
  );
}

export const Selection: Story = { render: () => <SelectableTable /> };

function FilterableTable() {
  const [status, setStatus] = useState('all');
  const [search, setSearch] = useState('');

  const query = search.trim().toLowerCase();
  const rows = MEMBERS.filter(
    (member) =>
      (status === 'all' || member.status === status) &&
      (member.name.toLowerCase().includes(query) ||
        member.email.toLowerCase().includes(query)),
  );

  return (
    <DataTable>
      <DataTableToolbar>
        <DataTableTabs tabs={STATUS_TABS} value={status} onChange={setStatus} />
      </DataTableToolbar>
      <DataTableSearch
        value={search}
        onChange={setSearch}
        placeholder="Search members"
      />
      <DataTableContent>
        <DataTableHeader>
          <DataTableRow className="hover:bg-transparent">
            <MemberColumns />
          </DataTableRow>
        </DataTableHeader>
        <DataTableBody>
          {rows.map((member) => (
            <DataTableRow key={member.id}>
              <MemberCells member={member} />
            </DataTableRow>
          ))}
        </DataTableBody>
      </DataTableContent>
      {rows.length === 0 && (
        <DataTableEmpty>
          <Empty>
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <Icon icon={IconSearch} size="lg" />
              </EmptyMedia>
              <EmptyTitle>No results for "{search.trim()}"</EmptyTitle>
            </EmptyHeader>
            <EmptyContent>
              <Button
                variant="outline"
                size="sm"
                onPress={() => {
                  setSearch('');
                  setStatus('all');
                }}
              >
                Clear filters
              </Button>
            </EmptyContent>
          </Empty>
        </DataTableEmpty>
      )}
    </DataTable>
  );
}

export const TabsAndSearch: Story = { render: () => <FilterableTable /> };

const PAGE_SIZE = 2;

function PaginatedTable() {
  const [page, setPage] = useState(1);

  const rows = MEMBERS.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  return (
    <DataTable>
      <DataTableContent>
        <DataTableHeader>
          <DataTableRow className="hover:bg-transparent">
            <MemberColumns />
          </DataTableRow>
        </DataTableHeader>
        <DataTableBody>
          {rows.map((member) => (
            <DataTableRow key={member.id}>
              <MemberCells member={member} />
            </DataTableRow>
          ))}
        </DataTableBody>
      </DataTableContent>
      <DataTablePagination
        page={page}
        pageCount={Math.ceil(MEMBERS.length / PAGE_SIZE)}
        onPageChange={setPage}
        totalItems={MEMBERS.length}
        pageSize={PAGE_SIZE}
      />
    </DataTable>
  );
}

export const Paginated: Story = { render: () => <PaginatedTable /> };

export const Refreshing: Story = {
  render: () => (
    <DataTable>
      <DataTableContent>
        <DataTableHeader>
          <DataTableRow className="hover:bg-transparent">
            <MemberColumns />
          </DataTableRow>
        </DataTableHeader>
        <DataTableBody isRefreshing>
          {MEMBERS.map((member) => (
            <DataTableRow key={member.id}>
              <MemberCells member={member} />
            </DataTableRow>
          ))}
        </DataTableBody>
      </DataTableContent>
    </DataTable>
  ),
};

export const EmptyState: Story = {
  render: () => (
    <DataTable>
      <DataTableContent>
        <DataTableHeader>
          <DataTableRow className="hover:bg-transparent">
            <MemberColumns />
          </DataTableRow>
        </DataTableHeader>
        <DataTableBody />
      </DataTableContent>
      <DataTableEmpty>
        <Empty>
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <Icon icon={IconUsers} size="lg" />
            </EmptyMedia>
            <EmptyTitle>No team members</EmptyTitle>
            <EmptyDescription>
              Invite someone to start running skills together.
            </EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button size="sm">Invite member</Button>
          </EmptyContent>
        </Empty>
      </DataTableEmpty>
    </DataTable>
  ),
};
