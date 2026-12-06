import type { ReactNode } from 'react';

export function FilterEmptyRow({ children }: { children: ReactNode }) {
  return (
    <div className="text-muted-foreground flex h-7 items-center px-2 text-sm">
      {children}
    </div>
  );
}
