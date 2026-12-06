import { Icon } from 'ui/components/Icon';
import { IconCheck, IconMinus, IconX } from '@tabler/icons-react';

import type { DeckSetupStepResult } from '@/types/electron-api';

export type DeckSetupResultsProps = {
  results: DeckSetupStepResult[];
};

const STATUS_ICON = { done: IconCheck, skipped: IconMinus, failed: IconX };
const STATUS_TEXT = { done: 'Done', skipped: 'Already set up', failed: 'Failed' };

export function DeckSetupResults({ results }: DeckSetupResultsProps) {
  return (
    <ul className="flex flex-col gap-1.5 text-sm">
      {results.map((result) => (
        <li key={result.label} className="flex items-start gap-2">
          <Icon
            icon={STATUS_ICON[result.status]}
            size="sm"
            className={result.status === 'failed' ? 'text-destructive' : 'text-muted-foreground'}
          />
          <span>
            {result.label}
            <span className="text-muted-foreground"> · {STATUS_TEXT[result.status]}</span>
            {result.detail ? (
              <span className="text-destructive block text-xs">{result.detail}</span>
            ) : null}
          </span>
        </li>
      ))}
    </ul>
  );
}
