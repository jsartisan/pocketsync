'use client';

import * as React from 'react';
import {
  Button as AriaButton,
  type ButtonProps as AriaButtonProps,
} from 'react-aria-components';

import { cn } from '../lib/utils';
import { inputStyles, type InputSize, type InputVariant } from './Input';

interface EditableContextValue {
  editing: boolean;
  value: string;
  disabled: boolean;
  readOnly: boolean;
  autosize: boolean;
  inputSize: InputSize;
  inputVariant: InputVariant;
  inputId: string;
  placeholder: string;
  onEdit: () => void;
  onCancel: () => void;
  onSubmit: () => void;
  onChange: (value: string) => void;
}

// scrollWidth of an input squeezed to zero width is its text alone, rounded to
// a whole pixel, so the padding, the border and that rounding go on top.
function fitWidthToText(el: HTMLInputElement) {
  el.style.width = '0';
  const style = getComputedStyle(el);
  const frame =
    parseFloat(style.paddingLeft) +
    parseFloat(style.paddingRight) +
    parseFloat(style.borderLeftWidth) +
    parseFloat(style.borderRightWidth);
  el.style.width = `${el.scrollWidth + frame + 1}px`;
}

const EditableContext = React.createContext<EditableContextValue | null>(null);

function useEditableContext(consumer: string) {
  const ctx = React.useContext(EditableContext);
  if (!ctx) throw new Error(`<${consumer}> must be used within <Editable>`);
  return ctx;
}

interface EditableProps extends Omit<React.ComponentProps<'div'>, 'onSubmit'> {
  defaultValue?: string;
  value?: string;
  onValueChange?: (value: string) => void;
  defaultEditing?: boolean;
  onSubmit?: (value: string) => void;
  onCancel?: () => void;
  placeholder?: string;
  disabled?: boolean;
  readOnly?: boolean;
  autosize?: boolean;
  inputSize?: InputSize;
  /** Which input skin the editing state wears — 'subtle' for dense panels,
   *  where a bordered field on every row is too much chrome. */
  inputVariant?: InputVariant;
}

function Editable({
  autosize = true,
  children,
  className,
  defaultEditing = false,
  defaultValue = '',
  disabled = false,
  inputSize = 'default',
  inputVariant = 'default',
  onCancel: onCancelProp,
  onSubmit: onSubmitProp,
  onValueChange,
  placeholder = 'Click to edit',
  readOnly = false,
  value: valueProp,
  ...props
}: EditableProps) {
  const inputId = React.useId();
  const [editing, setEditing] = React.useState(defaultEditing);
  const [draftValue, setDraftValue] = React.useState(valueProp ?? defaultValue);
  const previousValueRef = React.useRef(valueProp ?? defaultValue);

  const [syncedValueProp, setSyncedValueProp] = React.useState(valueProp);
  if (valueProp !== syncedValueProp) {
    setSyncedValueProp(valueProp);
    if (valueProp !== undefined) setDraftValue(valueProp);
  }

  const onChange = React.useCallback(
    (next: string) => {
      setDraftValue(next);
      onValueChange?.(next);
    },
    [onValueChange],
  );

  const onEdit = React.useCallback(() => {
    if (disabled || readOnly) return;
    previousValueRef.current = draftValue;
    setDraftValue(draftValue);
    setEditing(true);
  }, [disabled, readOnly, draftValue]);

  const onCancel = React.useCallback(() => {
    const prev = previousValueRef.current;
    setDraftValue(prev);
    setEditing(false);
    onCancelProp?.();
  }, [onCancelProp]);

  const onSubmit = React.useCallback(() => {
    setEditing(false);
    onSubmitProp?.(draftValue);
  }, [draftValue, onSubmitProp]);

  const ctx = React.useMemo<EditableContextValue>(
    () => ({
      editing,
      value: draftValue,
      disabled,
      readOnly,
      autosize,
      inputSize,
      inputVariant,
      inputId,
      placeholder,
      onEdit,
      onCancel,
      onSubmit,
      onChange,
    }),
    [
      editing,
      draftValue,
      disabled,
      readOnly,
      autosize,
      inputSize,
      inputVariant,
      inputId,
      placeholder,
      onEdit,
      onCancel,
      onSubmit,
      onChange,
    ],
  );

  return (
    <EditableContext.Provider value={ctx}>
      <div
        data-slot="editable"
        data-editing={editing ? '' : undefined}
        data-disabled={disabled ? '' : undefined}
        {...props}
        className={cn('inline-flex max-w-full min-w-0 items-center', className)}
      >
        {children}
      </div>
    </EditableContext.Provider>
  );
}

type EditablePreviewProps = Omit<React.ComponentProps<'input'>, 'size'>;

function EditablePreview({ className, ...props }: EditablePreviewProps) {
  const ctx = useEditableContext('EditablePreview');
  // Depends on the value, so React re-runs it and re-measures whenever the
  // text changes while the preview stays mounted. A first paint can use the
  // fallback font, so it measures again once the web font has loaded.
  const autosizePreview = React.useCallback(
    (el: HTMLInputElement | null) => {
      if (!el || !ctx.autosize) return;
      fitWidthToText(el);
      if (!document.fonts) return;
      let mounted = true;
      void document.fonts.ready.then(() => {
        if (mounted) fitWidthToText(el);
      });
      return () => {
        mounted = false;
      };
    },
    [ctx.value, ctx.autosize],
  );

  if (ctx.editing) return null;

  return (
    <input
      readOnly
      tabIndex={ctx.disabled ? undefined : 0}
      data-slot="editable-preview"
      data-empty={!ctx.value ? '' : undefined}
      data-disabled={ctx.disabled ? '' : undefined}
      data-readonly={ctx.readOnly ? '' : undefined}
      size={ctx.autosize ? 1 : undefined}
      value={ctx.value || ctx.placeholder}
      {...props}
      ref={autosizePreview}
      onClick={() => ctx.onEdit()}
      onFocus={() => ctx.onEdit()}
      onKeyDown={(e) => {
        if (e.key === 'Enter') ctx.onEdit();
      }}
      className={cn(
        inputStyles({ size: ctx.inputSize, variant: ctx.inputVariant }),
        'hover:shadow-50 hover:bg-background max-w-full cursor-text border-transparent bg-transparent px-1.5 text-ellipsis shadow-none',
        ctx.autosize && 'w-auto',
        className,
      )}
    />
  );
}

interface EditableInputProps extends Omit<
  React.ComponentProps<'input'>,
  'value' | 'onChange' | 'size'
> {
  autoSelect?: boolean;
}

function EditableInput({
  autoSelect = true,
  className,
  ...props
}: EditableInputProps) {
  const ctx = useEditableContext('EditableInput');

  const resizeInput = React.useCallback(
    (el: HTMLInputElement | null) => {
      if (!el || !ctx.autosize) return;
      fitWidthToText(el);
    },
    [ctx.autosize],
  );

  const focusOnOpen = React.useCallback(
    (el: HTMLInputElement) => {
      const frame = requestAnimationFrame(() => {
        el.focus();
        if (autoSelect) el.select();
        resizeInput(el);
      });
      return () => cancelAnimationFrame(frame);
    },
    [autoSelect, resizeInput],
  );

  if (!ctx.editing) return null;

  return (
    <input
      data-slot="editable-input"
      id={ctx.inputId}
      placeholder={ctx.placeholder}
      size={ctx.autosize ? 1 : undefined}
      {...props}
      ref={focusOnOpen}
      value={ctx.value}
      disabled={ctx.disabled}
      readOnly={ctx.readOnly}
      onChange={(e) => {
        ctx.onChange(e.target.value);
        resizeInput(e.target);
      }}
      onBlur={(e) => {
        const related = e.relatedTarget;
        if (
          related instanceof HTMLElement &&
          related.closest('[data-slot="editable"]')
        ) {
          return;
        }
        ctx.onSubmit();
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          ctx.onSubmit();
        }
        if (e.key === 'Escape') {
          e.preventDefault();
          ctx.onCancel();
        }
      }}
      className={cn(
        inputStyles({ size: ctx.inputSize, variant: ctx.inputVariant }),
        'px-1.5',
        ctx.autosize ? 'w-auto min-w-16' : 'w-full',
        className,
      )}
    />
  );
}

type EditableCancelProps = AriaButtonProps;

function EditableCancel({ className, ...props }: EditableCancelProps) {
  const ctx = useEditableContext('EditableCancel');

  if (!ctx.editing) return null;

  return (
    <AriaButton
      data-slot="editable-cancel"
      {...props}
      onPress={() => ctx.onCancel()}
      className={cn('cursor-default', className)}
    />
  );
}

type EditableSubmitProps = AriaButtonProps;

function EditableSubmit({ className, ...props }: EditableSubmitProps) {
  const ctx = useEditableContext('EditableSubmit');

  if (!ctx.editing) return null;

  return (
    <AriaButton
      data-slot="editable-submit"
      {...props}
      onPress={() => ctx.onSubmit()}
      className={cn('cursor-default', className)}
    />
  );
}

export {
  Editable,
  EditablePreview,
  EditableInput,
  EditableCancel,
  EditableSubmit,
  type EditableProps,
  type EditablePreviewProps,
  type EditableInputProps,
  type EditableCancelProps,
  type EditableSubmitProps,
};
