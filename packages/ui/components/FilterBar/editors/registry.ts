import type { FilterEditorRegistry } from '../types';

import { TextEditor } from './TextEditor';
import { MultiSelectEditor } from './MultiSelectEditor';
import { SingleSelectEditor } from './SingleSelectEditor';

/**
 * Editors every `FilterBar` understands. Pass `editors={{ myEditor: … }}` to add
 * your own (a date range, a folder picker) without touching this package — the
 * key you register is what `FilterField.editor` points at.
 */
export const defaultFilterEditors: FilterEditorRegistry = {
  multiSelect: MultiSelectEditor,
  singleSelect: SingleSelectEditor,
  text: TextEditor,
};
