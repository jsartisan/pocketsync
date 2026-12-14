import type { ReactNode } from 'react';

import { Button as AriaButton } from 'react-aria-components';
import { Icon } from 'ui/components/Icon';
import { toast } from 'ui/components/Toast';
import { Tooltip, TooltipTrigger } from 'ui/components/Tooltip';
import { cn } from 'ui/lib/utils';
import { IconFolderOpen } from '@tabler/icons-react';

import { canRevealInFolder, fileManagerName } from '@/shared/lib/this-device';

export type FilePathProps = {
  path: string;
  /** What to show in place of the full path, such as just the folder name. */
  children?: ReactNode;
  className?: string;
};

/** A file or folder path that opens its folder in the system file manager when pressed. */
export function FilePath({ path, children, className }: FilePathProps) {
  const label = children ?? path;
  if (!canRevealInFolder()) return <span className={className}>{label}</span>;

  const tooltip = `Show in ${fileManagerName()}`;
  const handlePress = () => {
    window.util.revealInFolder(path).catch((error: unknown) => {
      toast.error(`Couldn't show this in ${fileManagerName()}`, { description: String(error) });
    });
  };

  return (
    <TooltipTrigger delay={500}>
      <AriaButton
        aria-label={`${tooltip}: ${path}`}
        onPress={handlePress}
        className={cn(
          'group/path cursor-pointer text-left underline-offset-2 outline-none hover:underline focus-visible:underline',
          className
        )}
      >
        {label}
        <Icon
          icon={IconFolderOpen}
          size="xxs"
          className="ml-1 inline-block align-[-0.125em] opacity-60 group-hover/path:opacity-100"
        />
      </AriaButton>
      <Tooltip>{tooltip}</Tooltip>
    </TooltipTrigger>
  );
}
