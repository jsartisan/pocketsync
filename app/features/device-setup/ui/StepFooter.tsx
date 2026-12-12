import { Button } from 'ui/components/Button';

export type StepFooterProps = {
  summary?: string;
  actionLabel: string;
  isDisabled?: boolean;
  onAction: () => void;
};

/** The step's main action, kept in reach at the bottom of the screen. */
export function StepFooter({ summary, actionLabel, isDisabled, onAction }: StepFooterProps) {
  return (
    <div className="bg-background/95 sticky bottom-0 mt-auto flex items-center gap-4 border-t py-4 backdrop-blur">
      <p className="text-muted-foreground flex-1 text-sm">{summary}</p>
      <Button size="lg" className="min-w-40" isDisabled={isDisabled} onPress={onAction}>
        {actionLabel}
      </Button>
    </div>
  );
}
