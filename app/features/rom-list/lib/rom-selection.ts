export type ClickModifiers = { toggle: boolean; range: boolean };

/**
 * The selection after clicking a ROM row: a modifier-free click selects only
 * that row (or clears it when it was the only one selected), Ctrl/Cmd toggles
 * the row, and Shift selects the run from the last selected row to it.
 */
export function selectionAfterClick(
  selected: string[],
  orderedIds: string[],
  clickedId: string,
  { toggle, range }: ClickModifiers
): string[] {
  if (toggle) {
    return selected.includes(clickedId)
      ? selected.filter((id) => id !== clickedId)
      : [...selected, clickedId];
  }
  if (range && selected.length > 0) {
    const start = orderedIds.indexOf(selected[selected.length - 1]);
    const end = orderedIds.indexOf(clickedId);
    if (start === -1 || end === -1) return [clickedId];
    const [from, to] = start < end ? [start, end] : [end, start];
    const run = orderedIds.slice(from, to + 1);
    // Keep the anchor last so a further Shift-click extends from it.
    return [
      ...run.filter((id) => id !== selected[selected.length - 1]),
      selected[selected.length - 1],
    ];
  }
  return selected.length === 1 && selected[0] === clickedId ? [] : [clickedId];
}
