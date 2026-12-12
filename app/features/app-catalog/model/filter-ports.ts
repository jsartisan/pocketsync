import type { PortStatus } from '@/types/app';

/** Ports whose name, platform or description holds every word of the query, ignoring case. */
export function filterPorts(ports: PortStatus[], query: string): PortStatus[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return ports;
  const matches: PortStatus[] = [];
  for (const port of ports) {
    const text = `${port.name} ${port.platform} ${port.description}`.toLowerCase();
    if (!words.every((word) => text.includes(word))) continue;
    matches.push(port);
  }
  return matches;
}
