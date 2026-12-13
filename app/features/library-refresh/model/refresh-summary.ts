import { pluralize } from '@/utils/string.utils';
import type { LibraryRefreshResult } from '@/types/electron-api';

export type RefreshSummary = {
  title: string;
  description: string;
  /** Some files could not be read or imported. */
  hasProblems: boolean;
};

export function summarizeRefresh({ added, removed, failed }: LibraryRefreshResult): RefreshSummary {
  const changes: string[] = [];
  if (added > 0) changes.push(`${added} ${pluralize(added, 'game')} added`);
  if (removed > 0) changes.push(`${removed} ${pluralize(removed, 'game')} removed`);
  if (failed.length > 0) {
    changes.push(`${failed.length} ${pluralize(failed.length, 'file')} couldn't be imported`);
  }
  return {
    title: 'Library refreshed',
    description: changes.length > 0 ? `${changes.join(', ')}.` : 'No changes found.',
    hasProblems: failed.length > 0,
  };
}
