import { getSystemDisplayName } from '@/utils/systems';
import type { OrganizePlan, PlannedUnit } from '@/types/organize';

export type OrganizeGroup = {
  key: string;
  label: string;
  units: PlannedUnit[];
};

export type OrganizeCounts = {
  games: number;
  bios: number;
  files: number;
  renamed: number;
};

/** BIOS files first, then one group per system, in the order the plan lists them. */
export function groupUnits(units: PlannedUnit[]): OrganizeGroup[] {
  const groups = new Map<string, OrganizeGroup>();
  for (const unit of units) {
    const key = unit.kind === 'bios' ? 'bios' : (unit.system ?? 'other');
    const label = unit.kind === 'bios' || !unit.system ? 'BIOS' : getSystemDisplayName(unit.system);
    const group = groups.get(key) ?? { key, label, units: [] };
    group.units.push(unit);
    groups.set(key, group);
  }
  return [...groups.values()];
}

export function countPlan(plan: OrganizePlan): OrganizeCounts {
  const counts: OrganizeCounts = { games: 0, bios: 0, files: 0, renamed: 0 };
  for (const unit of plan.units) {
    counts.files += unit.moves.length;
    if (unit.renamed) counts.renamed += 1;
    if (unit.kind === 'bios') {
      counts.bios += 1;
      continue;
    }
    counts.games += 1;
  }
  return counts;
}

function plural(count: number, one: string, many: string) {
  return `${count} ${count === 1 ? one : many}`;
}

/** "3 games and 1 BIOS file will move (7 files). 2 already in place." */
export function describePlan(plan: OrganizePlan): string {
  const counts = countPlan(plan);
  const parts: string[] = [];
  if (counts.games > 0) parts.push(plural(counts.games, 'game', 'games'));
  if (counts.bios > 0) parts.push(plural(counts.bios, 'BIOS file', 'BIOS files'));
  const placed = plan.inPlace > 0 ? ` ${plan.inPlace} already in place.` : '';
  if (parts.length === 0) return `Nothing to move.${placed}`;
  const renamed = counts.renamed > 0 ? `, ${counts.renamed} renamed` : '';
  return `${parts.join(' and ')} will move (${plural(counts.files, 'file', 'files')}${renamed}).${placed}`;
}
