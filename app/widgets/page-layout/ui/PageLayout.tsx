import type { ReactNode } from 'react';

import { AppToolbar } from '@/widgets/app-toolbar/ui/AppToolbar';

export type PageLayoutProps = {
  title: ReactNode;
  subtitle?: ReactNode;
  messages?: ReactNode;
  children: ReactNode;
};

/** A titled page under the app toolbar, scrolling as one column. */
export function PageLayout({ title, subtitle, messages, children }: PageLayoutProps) {
  return (
    <div className="flex h-full min-h-0 flex-col">
      <AppToolbar />
      <div className="min-h-0 flex-1 overflow-auto pb-8">
        <header className="px-5 pb-4">
          <h1 className="text-2xl font-semibold">{title}</h1>
          {subtitle ? (
            <p className="text-muted-foreground mt-1 max-w-xl text-sm">{subtitle}</p>
          ) : null}
        </header>
        {messages ? <div className="mb-4 px-5">{messages}</div> : null}
        <div className="px-5">{children}</div>
      </div>
    </div>
  );
}
