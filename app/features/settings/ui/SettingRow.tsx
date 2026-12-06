import type { ReactNode } from 'react';

export type SettingRowProps = {
  title?: string;
  description?: ReactNode;
  children: ReactNode;
};

export function SettingRow({ title, description, children }: SettingRowProps) {
  return (
    <div className="flex flex-col items-stretch gap-4 md:flex-row md:items-start md:justify-between md:gap-8">
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        {title ? <span className="text-sm font-medium">{title}</span> : null}
        {description ? (
          <div className="text-muted-foreground text-sm leading-snug">{description}</div>
        ) : null}
      </div>
      <div className="flex shrink-0 md:w-64 md:justify-end">{children}</div>
    </div>
  );
}
