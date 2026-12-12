import type { ReactNode } from 'react';
import { Icon } from 'ui/components/Icon';
import { Button } from 'ui/components/Button';
import { IconChevronLeft } from '@tabler/icons-react';

export type StepHeaderProps = {
  title: string;
  description?: string;
  onBack?: () => void;
  actions?: ReactNode;
};

export function StepHeader({ title, description, onBack, actions }: StepHeaderProps) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      {onBack ? (
        <Button variant="outline" size="icon" onPress={onBack} aria-label="Back">
          <Icon icon={IconChevronLeft} size="sm" />
        </Button>
      ) : null}
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
        {description ? <p className="text-muted-foreground text-sm">{description}</p> : null}
      </div>
      {actions}
    </div>
  );
}
