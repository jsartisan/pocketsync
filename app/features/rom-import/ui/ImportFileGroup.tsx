import type { ReactNode } from 'react';
import { Disclosure, DisclosureHeader, DisclosurePanel } from 'ui/components/Disclosure';

import { FilePath } from '@/shared/ui/FilePath';

import type { ImportedFile } from '../model/import-summary';

const MAX_LISTED = 100;

export type ImportFileGroupProps = {
  title: ReactNode;
  /** Said once under the title when every file shares it, such as the reason they failed. */
  description?: string | null;
  files: ImportedFile[];
  showReasons: boolean;
};

/** A collapsed list of files the scan passed over, opened only when the user wants the detail. */
export function ImportFileGroup({ title, description, files, showReasons }: ImportFileGroupProps) {
  const listed = files.slice(0, MAX_LISTED);
  const hidden = files.length - listed.length;

  return (
    <Disclosure>
      <DisclosureHeader summary={description}>{title}</DisclosureHeader>
      <DisclosurePanel>
        {description ? <p className="text-muted-foreground mb-2 text-xs">{description}</p> : null}
        <ul className="divide-border flex flex-col divide-y">
          {listed.map((file) => (
            <li key={file.path} className="flex min-w-0 flex-col gap-0.5 py-1.5">
              <span className="truncate" title={file.name}>
                {file.name}
              </span>
              {file.folder ? (
                <FilePath path={file.path} className="text-muted-foreground truncate text-xs">
                  {file.folder}
                </FilePath>
              ) : null}
              {showReasons ? <span className="text-destructive text-xs">{file.reason}</span> : null}
            </li>
          ))}
        </ul>
        {hidden > 0 ? (
          <p className="text-muted-foreground mt-2 text-xs">and {hidden} more</p>
        ) : null}
      </DisclosurePanel>
    </Disclosure>
  );
}
