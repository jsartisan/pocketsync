import { BadgeLink } from 'ui/components/Badge';
import { useMatchRoute } from '@tanstack/react-router';

export type TagsSectionProps = {
  tags: string[];
};

export function TagsSection({ tags }: TagsSectionProps) {
  const matchRoute = useMatchRoute();
  if (tags.length === 0) {
    return <p className="text-muted-foreground px-2 text-xs">No tags yet</p>;
  }
  return (
    <ul className="flex flex-wrap gap-1.5 px-2">
      {tags.map((tag) => {
        const isCurrent = !!matchRoute({ to: '/tags/$tag', params: { tag }, fuzzy: true });
        return (
          <li key={tag}>
            <BadgeLink
              href={`/tags/${encodeURIComponent(tag)}`}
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
