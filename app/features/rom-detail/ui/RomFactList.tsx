import type { ReactNode } from 'react';

export type RomFact = { label: string; value: ReactNode };

export type RomFactListProps = {
  facts: RomFact[];
};

/** Label and value rows, with the label in a narrow muted column. Rows without a value are left out. */
export function RomFactList({ facts }: RomFactListProps) {
  return (
    <dl className="grid grid-cols-[minmax(6rem,auto)_1fr] gap-x-6 gap-y-3 text-sm">
      {facts.map(({ label, value }) =>
        value ? (
          <div key={label} className="contents">
            <dt className="text-muted-foreground pt-0.5 text-[11px] font-semibold tracking-wide uppercase">
              {label}
            </dt>
            <dd className="min-w-0 break-words">{value}</dd>
          </div>
        ) : null
      )}
    </dl>
  );
}
