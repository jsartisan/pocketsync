const DAY_MS = 1000 * 60 * 60 * 24;

export function formatSize(size: number): string {
  if (size < 1024) return size + ' bytes';
  if (size < 1024 * 1024) return (size / 1024).toFixed(1) + ' KB';
  return (size / (1024 * 1024)).toFixed(2) + ' MB';
}

/** "Today", "3 days ago", "January 5", or "Jan 5, 2024". */
export function formatImportDate(ts: number): string {
  const d = new Date(ts);
  if (isNaN(d.getTime())) return String(ts);

  const now = new Date();
  const diffDays = Math.floor((now.getTime() - ts) / DAY_MS);

  if (diffDays > 0 && diffDays < 7) {
    return `${diffDays} day${diffDays > 1 ? 's' : ''} ago`;
  }

  if (
    now.getFullYear() === d.getFullYear() &&
    now.getMonth() === d.getMonth() &&
    now.getDate() === d.getDate()
  ) {
    return 'Today';
  }

  if (now.getFullYear() === d.getFullYear()) {
    return d.toLocaleDateString(undefined, { month: 'long', day: 'numeric' });
  }

  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

export function formatAchievementDate(dateEarned: string | undefined): string {
  if (!dateEarned) return '';

  const date = new Date(dateEarned);
  const now = new Date();
  const diffDays = Math.floor((now.getTime() - date.getTime()) / DAY_MS);

  if (diffDays === 0) return 'Achieved today';
  if (diffDays === 1) return 'Achieved yesterday';
  if (diffDays < 7) return `Achieved ${diffDays} days ago`;

  return `Achieved ${date.toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    ...(now.getFullYear() !== date.getFullYear() && { year: 'numeric' }),
  })}`;
}

export const raMediaUrl = (path: string) =>
  `https://media.retroachievements.org/${path.replace(/^\//, '')}`;
export const raBadgeUrl = (badgeName: string) => raMediaUrl(`Badge/${badgeName}.png`);
