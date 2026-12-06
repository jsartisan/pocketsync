import { IconAlertCircle, IconAlertTriangle, IconCircleCheck, IconX } from '@tabler/icons-react';

import type { ImportSummary } from '../model/import-summary';
import { ImportResultSection } from './ImportResultSection';

export type ImportResultsProps = {
  summary: ImportSummary;
};

export function ImportResults({ summary }: ImportResultsProps) {
  const { successes, duplicates, errors } = summary;

  return (
    <div className="mt-8">
      {successes > 0 ? (
        <ImportResultSection
          icon={IconCircleCheck}
          iconClassName="text-success"
          title={`${successes} ROM${successes === 1 ? '' : 's'} were added successfully`}
        />
      ) : (
        <ImportResultSection
          icon={IconX}
          iconClassName="text-destructive"
          title="No ROMs were imported successfully"
        />
      )}
      {duplicates.length > 0 ? (
        <ImportResultSection
          icon={IconAlertTriangle}
          iconClassName="text-warning"
          title={`${duplicates.length} ${duplicates.length === 1 ? 'duplicate' : 'duplicates'} ignored`}
          subtitle="Duplicates detected by file content check (MD5 hash)"
          items={duplicates}
        />
      ) : null}
      {errors.length > 0 ? (
        <ImportResultSection
          icon={IconAlertCircle}
          iconClassName="text-destructive"
          title={`${errors.length} ${errors.length === 1 ? 'file' : 'files'} could not be imported`}
          items={errors}
        />
      ) : null}
    </div>
  );
}
