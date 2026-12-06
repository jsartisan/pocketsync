import type { ImportSummary } from '../model/import-summary';
import { ImportStat } from './ImportStat';
import { ImportFileGroup } from './ImportFileGroup';

export type ImportResultsProps = {
  summary: ImportSummary;
};

/** What a scan added, what the library already had, and what it couldn't import, grouped. */
export function ImportResults({ summary }: ImportResultsProps) {
  const { added, duplicates, problems, problemCount } = summary;
  const nothingFound = added === 0 && duplicates.length === 0 && problemCount === 0;

  return (
    <section aria-label="Import results" className="flex flex-col gap-3">
      <div className="grid grid-cols-3 gap-2">
        <ImportStat label="Added" value={added} tone="success" />
        <ImportStat label="Already in library" value={duplicates.length} tone="muted" />
        <ImportStat label="Couldn't import" value={problemCount} tone="destructive" />
      </div>
      {nothingFound ? (
        <p className="text-muted-foreground text-sm">
          No games were found in that folder. Pick the folder that holds your games, such as
          Emulation or roms.
        </p>
      ) : null}
      {problems.length > 0 || duplicates.length > 0 ? (
        <div className="flex flex-col">
          {problems.map((group) => (
            <ImportFileGroup
              key={group.kind}
              title={group.title}
              description={group.sharedReason}
              files={group.files}
              showReasons={group.sharedReason === null}
            />
          ))}
          {duplicates.length > 0 ? (
            <ImportFileGroup
              title={`${duplicates.length} already in your library`}
              description="Skipped because the library has a game with the same contents."
              files={duplicates}
              showReasons={false}
            />
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
