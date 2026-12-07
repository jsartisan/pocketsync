export type ClickModifiers = { toggle: boolean; range: boolean };

export type RowClickResult = { kind: 'open'; id: string } | { kind: 'select'; ids: string[] };

/**
 * What a mouse click on a ROM row does: a modifier-free click opens the game,
 * Ctrl/Cmd toggles the row in the selection, and Shift selects the run from
 * the last selected row to it.
 */
export function rowClickResult(
  selected: string[],
  orderedIds: string[],
  clickedId: string,
  { toggle, range }: ClickModifiers
): RowClickResult {
  if (toggle) {
    const ids = selected.includes(clickedId)
      ? selected.filter((id) => id !== clickedId)
      : [...selected, clickedId];
    return { kind: 'select', ids };
  }
  if (!range) return { kind: 'open', id: clickedId };
  const anchor = selected[selected.length - 1];
  const start = orderedIds.indexOf(anchor);
  const end = orderedIds.indexOf(clickedId);
  if (anchor === undefined || start === -1 || end === -1) {
    return { kind: 'select', ids: [clickedId] };
  }
  const [from, to] = start < end ? [start, end] : [end, start];
  const run = orderedIds.slice(from, to + 1);
  // Keep the anchor last so a further Shift-click extends from it.
  return { kind: 'select', ids: [...run.filter((id) => id !== anchor), anchor] };
}
