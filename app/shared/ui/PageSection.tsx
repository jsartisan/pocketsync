import type { ReactNode } from 'react';

export type PageSectionProps = {
  title: string;
  description: string;
  children: ReactNode;
};

/** A titled group of a page, such as a section of Apps or This Device. */
export function PageSection({ title, description, children }: PageSectionProps) {
  return (
    <section className="flex flex-col gap-3">
      <header>
        <h2 className="text-base font-semibold">{title}</h2>
        <p className="text-muted-foreground text-sm">{description}</p>
      </header>
      {children}
    </section>
  );
}
