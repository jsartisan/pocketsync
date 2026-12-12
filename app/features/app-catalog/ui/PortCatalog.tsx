import { useState } from 'react';
import { IconSearch } from '@tabler/icons-react';
import { SearchField } from 'react-aria-components';
import { Button } from 'ui/components/Button';
import { Icon } from 'ui/components/Icon';
import { InputGroup, InputGroupAddon, InputGroupInput } from 'ui/components/InputGroup';

import type { PortStatus } from '@/types/app';

import { PortGrid } from './PortGrid';
import { filterPorts } from '../model/filter-ports';

const PAGE = 30;

export type PortCatalogProps = {
  ports: PortStatus[];
};

/** Every Recompa port, searchable, shown a page at a time. */
export function PortCatalog({ ports }: PortCatalogProps) {
  const [query, setQuery] = useState('');
  const [shown, setShown] = useState(PAGE);
  const matches = filterPorts(ports, query);

  const handleQueryChange = (value: string) => {
    setQuery(value);
    setShown(PAGE);
  };
  const handleShowMore = () => setShown((count) => count + PAGE);

  return (
    <div className="flex flex-col gap-3">
      <SearchField aria-label="Search ports" value={query} onChange={handleQueryChange}>
        <InputGroup>
          <InputGroupAddon align="inline-start">
            <Icon icon={IconSearch} size="xs" />
          </InputGroupAddon>
          <InputGroupInput placeholder={`Search ${ports.length} ports`} />
        </InputGroup>
      </SearchField>
      {matches.length === 0 ? (
        <p className="text-muted-foreground text-sm">No port matches “{query}”.</p>
      ) : (
        <PortGrid ports={matches.slice(0, shown)} />
      )}
      {matches.length > shown ? (
        <Button variant="outline" onPress={handleShowMore}>
          Show more ({matches.length - shown} left)
        </Button>
      ) : null}
    </div>
  );
}
