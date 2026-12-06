import log from 'electron-log/renderer';
import { IconCopy } from '@tabler/icons-react';
import { Button } from 'ui/components/Button';
import { Icon } from 'ui/components/Icon';
import { toast } from 'ui/components/Toast';

export type RomHashRowProps = {
  label: string;
  hash: string;
};

export function RomHashRow({ label, hash }: RomHashRowProps) {
  const handleCopy = async () => {
    if (!hash) return;
    try {
      await navigator.clipboard.writeText(hash);
      toast.success('Copied!', { description: 'Hash copied to clipboard', duration: 2000 });
    } catch (error) {
      log.error('Failed to copy hash:', error);
    }
  };

  return (
    <li className="flex flex-wrap items-center justify-between gap-2 py-1">
      <span className="text-muted-foreground text-xs uppercase">{label}:</span>
      <div className="flex items-center gap-1">
        <code className="bg-secondary rounded-sm px-1.5 py-1 font-mono text-xs break-all">
          {hash}
        </code>
        <Button variant="ghost" size="icon-xs" aria-label="Copy hash" onPress={handleCopy}>
          <Icon icon={IconCopy} size="xs" />
        </Button>
      </div>
    </li>
  );
}
