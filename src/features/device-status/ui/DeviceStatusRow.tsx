import type { ElementType, ReactNode } from 'react';
import { Icon } from 'ui/components/Icon';

export type DeviceStatusRowProps = {
  icon: ElementType;
  label: string;
  children: ReactNode;
};

export function DeviceStatusRow({ icon, label, children }: DeviceStatusRowProps) {
  return (
    <div className="flex items-center gap-3">
      <Icon icon={icon} size="sm" className="text-primary" />
      <span className="min-w-32 font-semibold">{label}</span>
      {children}
    </div>
  );
}
