import type { AppKind, AppStatus } from '@/types/app';

/** A section of the Apps tab. Ports the library unlocks lead; ports still missing their game follow. */
export type AppSectionId = 'unlocked' | Exclude<AppKind, 'port'> | 'locked-port';

const SECTION_OF_KIND: Record<Exclude<AppKind, 'port'>, AppSectionId> = {
  frontend: 'frontend',
  driver: 'driver',
  pc: 'pc',
};

function sectionOf(app: AppStatus): AppSectionId {
  if (app.kind !== 'port') return SECTION_OF_KIND[app.kind];
  return app.unlock && app.unlock.libraryGames.length > 0 ? 'unlocked' : 'locked-port';
}

/** The apps in each section, by name. */
export function groupApps(apps: AppStatus[]): Map<AppSectionId, AppStatus[]> {
  const sections = new Map<AppSectionId, AppStatus[]>();
  const byName = [...apps].sort((a, b) => a.name.localeCompare(b.name));
  for (const app of byName) {
    const id = sectionOf(app);
    const section = sections.get(id);
    if (section) section.push(app);
    else sections.set(id, [app]);
  }
  return sections;
}
