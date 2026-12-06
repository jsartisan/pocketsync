/** Sets `key = "value"` lines in a RetroArch config, keeping every other line as it was. */
export function mergeRetroArchConfig(current: string | null, updates: Record<string, string>) {
  const written = new Set<string>();
  const lines = (current ?? '').split('\n');
  if (lines.at(-1) === '') lines.pop();
  const merged = lines.map((line) => {
    const key = line.match(/^\s*([\w.]+)\s*=/)?.[1];
    if (!key || !(key in updates)) return line;
    written.add(key);
    return `${key} = "${updates[key]}"`;
  });
  for (const [key, value] of Object.entries(updates)) {
    if (!written.has(key)) merged.push(`${key} = "${value}"`);
  }
  return `${merged.join('\n')}\n`;
}

const escapeXml = (value: string) =>
  value.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;');

/** Sets `<string name=… value=… />` entries in ES-DE's es_settings.xml, keeping the rest. */
export function mergeEsdeSettings(current: string | null, updates: Record<string, string>) {
  let xml = current ?? '<?xml version="1.0"?>\n';
  for (const [name, value] of Object.entries(updates)) {
    const entry = `<string name="${name}" value="${escapeXml(value)}" />`;
    const existing = new RegExp(`<string name="${name}" value="[^"]*"\\s*/>`);
    if (existing.test(xml)) {
      xml = xml.replace(existing, () => entry);
    } else {
      xml = `${xml.replace(/\n?$/, '\n')}${entry}\n`;
    }
  }
  return xml;
}
