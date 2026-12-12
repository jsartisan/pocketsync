import { cn } from 'ui/lib/utils';

import type { AcceptButton } from '@/types/emulator';

const POSITIONS: { button: AcceptButton | 'north' | 'west'; cell: string }[] = [
  { button: 'north', cell: 'col-start-2 row-start-1' },
  { button: 'west', cell: 'col-start-1 row-start-2' },
  { button: 'east', cell: 'col-start-3 row-start-2' },
  { button: 'south', cell: 'col-start-2 row-start-3' },
];

export type FaceButtonsProps = {
  accept: AcceptButton;
};

/** A handheld's four face buttons, with the one that confirms filled in. */
export function FaceButtons({ accept }: FaceButtonsProps) {
  return (
    <div className="grid grid-cols-3 grid-rows-3 gap-1" aria-hidden>
      {POSITIONS.map(({ button, cell }) => (
        <span
          key={button}
          className={cn(
            'flex size-11 items-center justify-center rounded-full border-2 text-lg font-bold',
            cell,
            button === accept ? 'bg-foreground border-foreground text-background' : 'border-border'
          )}
        >
          {button === accept ? 'A' : null}
        </span>
      ))}
    </div>
  );
}
