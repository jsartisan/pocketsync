import { LinkButton } from 'ui/components/LinkButton';

import { StepHeader } from './StepHeader';
import { SystemRunRow } from './SystemRunRow';
import { isFinished, type SystemRun } from '../model/setup-store';

export type InstallStepProps = {
  deviceName: string;
  runs: readonly SystemRun[];
  running: boolean;
};

/** One row per picked system, filling in as its emulator, core and games install. */
export function InstallStep({ deviceName, runs, running }: InstallStepProps) {
  let ready = 0;
  let failed = 0;
  for (const run of runs) {
    if (run.phase.kind === 'ready') ready += 1;
    if (run.phase.kind === 'failed') failed += 1;
  }
  const done = !running && runs.every((run) => isFinished(run.phase));
  const title = done ? `Your ${deviceName} is ready` : `Setting up your ${deviceName}`;
  const description = done
    ? failed === 0
      ? 'Every system you picked is set up. Open ES-DE to play.'
      : `${ready} of ${runs.length} systems are set up. The others say what went wrong.`
    : `${ready} of ${runs.length} systems ready. You can leave this screen, and setup keeps going.`;
  return (
    <>
      <StepHeader title={title} description={description} />
      <div className="flex flex-col gap-2">
        {runs.map((run) => (
          <SystemRunRow key={run.system} run={run} />
        ))}
      </div>
      {done ? (
        <div className="mt-auto flex justify-end border-t py-4">
          <LinkButton to="/$shelf" params={{ shelf: 'library' }} size="lg" className="min-w-40">
            Go to library
          </LinkButton>
        </div>
      ) : null}
    </>
  );
}
