import type { ReactNode } from 'react';
import { IconChevronLeft } from '@tabler/icons-react';
import { Icon } from 'ui/components/Icon';
import { Button } from 'ui/components/Button';

export type GameHeaderBarProps = {
  title: string;
  onBack: () => void;
  actions?: ReactNode;
};

/** A sticky bar with Back, the game's name once the hero scrolls away, and a menu. */
export function GameHeaderBar({ title, onBack, actions }: GameHeaderBarProps) {
  return (
    <header className="app-region-drag sticky top-0 z-20 flex h-14 shrink-0 items-center gap-1 px-2 md:h-12">
      <div
        aria-hidden
        className="bg-background/85 scroll-reveal absolute inset-0 -z-10 border-b backdrop-blur-md"
      />
      <Button
        variant="ghost"
        size="icon"
        className="app-region-no-drag md:w-auto md:px-2 md:pointer-coarse:w-auto"
        aria-label="Back"
        onPress={onBack}
      >
        <Icon icon={IconChevronLeft} size="md" />
        <span className="max-md:sr-only">Back</span>
      </Button>
      <p className="scroll-reveal min-w-0 flex-1 truncate text-base font-semibold">{title}</p>
      <div className="app-region-no-drag flex items-center">{actions}</div>
    </header>
  );
}
