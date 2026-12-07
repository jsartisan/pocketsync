import { BadgeLink } from 'ui/components/Badge';
import { useMatchRoute } from '@tanstack/react-router';

import type { Shelf } from '@/entities/rom/model/shelf';

export type TagsSectionProps = {
  shelf: Shelf;
  tags: string[];
};

export function TagsSection({ shelf, tags }: TagsSectionProps) {
  const matchRoute = useMatchRoute();
  if (tags.length === 0) {
    return <p className="text-muted-foreground px-2 text-xs">No tags yet</p>;
  }
  return (
    <ul className="flex flex-wrap gap-1.5 px-2">
      {tags.map((tag) => {
        const isCurrent = !!matchRoute({
          to: '/$shelf/tags/$tag',
          params: { shelf, tag },
          fuzzy: true,
        });
        return (
          <li key={tag}>
            <BadgeLink
              href={`/${shelf}/tags/${encodeURIComponent(tag)}`}
              variant={isCurrent ? 'default' : 'secondary'}
              size="lg"
            >
              {tag}
            </BadgeLink>
          </li>
        );
      })}
    </ul>
  );
}
