import type { ReactNode } from 'react';

export type SettingsSectionProps = {
  title: string;
  children: ReactNode;
};

export function SettingsSection({ title, children }: SettingsSectionProps) {
  return (
    <section className="flex flex-col gap-4">
      <h3 className="text-lg font-semibold">{title}</h3>
      <div className="flex flex-col gap-6">{children}</div>
    </section>
  );
}
