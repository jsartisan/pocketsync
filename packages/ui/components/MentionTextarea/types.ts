import type { TextareaVariant } from '../Textarea';

export interface MentionItem {
  /** Unique identifier stored in the serialized value, e.g. a node variableName */
  id: string;
  /** Display label shown in the dropdown and chip */
  label: string;
  /** Optional thumbnail rendered next to the label in the dropdown —
   *  used for image mentions where the label alone is meaningless. */
  imageUrl?: string;
}

export interface MentionTextareaProps {
  /** Serialized string value with `{{id}}` tokens for mentions */
  value: string;
  /** Called with the serialized string on every edit */
  onChange: (value: string) => void;
  /** Available mention items for the autocomplete */
  mentions: MentionItem[];
  placeholder?: string;
  /** Same variants as `Textarea`; defaults to `subtle`. */
  variant?: TextareaVariant;
  className?: string;
  /** Classes for the editable surface itself, merged over the textarea look. */
  editorClassName?: string;
  /** The character that opens the autocomplete. Defaults to `@`. */
  trigger?: string;
  /** Let the typed query hold spaces, for names made of several words. */
  allowSpaces?: boolean;
  /** Which side of the caret the list opens on. Defaults to below. */
  listPlacement?: 'top-start' | 'bottom-start';
  /** Not editable, e.g. while a reply is being made. */
  disabled?: boolean;
  /** Enter, with no Shift and no list open, asks to send. Shift+Enter breaks the line. */
  onSubmit?: () => void;
  /** Files pasted into the box. Handing them over stops the paste. */
  onPasteFiles?: (files: File[]) => void;
  /** Put the caret at the end as soon as the editor is made. */
  autoFocus?: boolean;
}
