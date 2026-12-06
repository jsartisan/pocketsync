import type { ReactNode } from 'react';
import { Icon, type IconProps } from 'ui/components/Icon';

import { cn } from 'ui/lib/utils';

export type ImportResultSectionProps = {
  icon: IconProps['icon'];
  iconClassName: string;
  title: ReactNode;
  subtitle?: string;
  items?: string[];
};

export function ImportResultSection({
  icon,
  iconClassName,
  title,
  subtitle,
  items = [],
}: ImportResultSectionProps) {
  return (
    <section className="mt-4">
      <h3 className="flex items-center gap-1 font-semibold">
        <Icon icon={icon} size="sm" className={cn('shrink-0', iconClassName)} />
        {title}
      </h3>
      {subtitle ? <p className="text-muted-foreground ml-5.5 text-sm">{subtitle}</p> : null}
      {items.length > 0 ? (
        <ul className="mt-2 ml-5.5 list-disc pl-4 text-sm">
          {items.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}
