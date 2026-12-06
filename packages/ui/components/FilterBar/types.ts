import type { ComponentType, ElementType } from 'react';

export type FilterOperator = 'is' | 'isNot';

export interface FilterOption {
  id: string;
  label: string;
}

/**
 * One applied filter. Values are always strings so the whole set survives a URL
 * round trip — each editor decides how to read its own list (one id, many ids,
 * a free-text term, a `[min, max]` pair…).
 */
export interface AppliedFilter {
  fieldId: string;
  operator: FilterOperator;
  values: string[];
}

export interface FilterField {
  id: string;
  label: string;
  icon?: ElementType;
  /**
   * Operators this field supports. Anything beyond `is` also surfaces as a
   * "<label> is not" row in the field picker while the user is typing.
   * Defaults to `['is']`.
   */
  operators?: FilterOperator[];
  /** Key into the editor registry — `multiSelect`, `singleSelect`, `text`, or your own. */
  editor: string;
  /** The options the value editor lists, narrowed by the typed query. */
  options?: FilterOption[];
  /**
   * Token value text. Defaults to the comma-joined option labels, falling back
   * to the raw values — so async fields should use human-readable ids.
   */
  formatValues?: (values: string[], options: FilterOption[]) => string;
  /** Empty-state copy for the value editor. */
  emptyLabel?: string;
}

export interface FilterEditorProps {
  field: FilterField;
  values: string[];
  /** Text typed in the bar while this editor is open — it narrows these options only. */
  query: string;
  /**
   * Upserts the filter and keeps the editor open (multi-select: the token
   * live-updates). Pass the options you resolved so the token can show labels
   * instead of raw ids — essential for async fields keyed by uuid.
   */
  onChange: (values: string[], options?: FilterOption[]) => void;
  /** Upserts the filter, closes the editor and reopens the field picker (single-select, text). */
  onCommit: (values: string[], options?: FilterOption[]) => void;
}

/** Maps `FilterField.editor` keys to the component that renders the value editor. */
export type FilterEditorRegistry = Record<
  string,
  ComponentType<FilterEditorProps>
>;
