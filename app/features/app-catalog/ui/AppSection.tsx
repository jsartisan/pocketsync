import type { ReactNode } from 'react';

export type AppSectionProps = {
  title: string;
  description: string;
  children: ReactNode;
};

/** A titled group of the Apps tab. */
export function AppSection({ title, description, children }: AppSectionProps) {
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
