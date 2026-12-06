export type OrganizeFileListProps = {
  title: string;
  items: { key: string; label: string; detail?: string }[];
};

/** A short scrolling list of files that stay where they are. */
export function OrganizeFileList({ title, items }: OrganizeFileListProps) {
  if (items.length === 0) return null;
  return (
    <section className="mt-4">
      <h4 className="text-sm font-semibold">{title}</h4>
      <ul className="bg-card mt-1 max-h-48 space-y-1 overflow-auto rounded-md border p-3 text-xs">
        {items.map((item) => (
          <li key={item.key}>
            <span className="font-mono break-all">{item.label}</span>
            {item.detail ? <span className="text-muted-foreground"> · {item.detail}</span> : null}
          </li>
        ))}
      </ul>
    </section>
  );
}
