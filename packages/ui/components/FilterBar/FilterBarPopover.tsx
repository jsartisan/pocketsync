'use client';

import type { KeyboardEvent, RefObject } from 'react';

import type { FilterEditorRegistry } from './types';
import type { UseFilterBarResult } from './use-filter-bar';

import { Popover } from '../Popover';
import { FilterFieldList } from './FilterFieldList';
import { FilterValueEditor } from './FilterValueEditor';

interface FilterBarPopoverProps {
  bar: UseFilterBarResult;
  editors: FilterEditorRegistry;
  triggerRef: RefObject<HTMLDivElement | null>;
  /**
   * Non-modal popovers get no outside-press handling from react-aria
   * (`isDismissable: !isNonModal`), so the bar dismisses itself and needs this
   * node to tell "pressed inside the popover" from "pressed elsewhere".
   */
  popoverRef: RefObject<HTMLDivElement | null>;
}

export function FilterBarPopover({
  bar,
  editors,
  popoverRef,
  triggerRef,
}: FilterBarPopoverProps) {
  const isEditing = bar.mode === 'value' && bar.activeField;
  const isOpen =
    Boolean(isEditing) ||
    (bar.mode === 'fields' && bar.fieldEntries.length > 0);

  const handleKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'Escape' && isEditing) {
      event.preventDefault();
      event.stopPropagation();
      bar.backToFields();
    }
  };

  const renderContent = () => {
    if (isEditing && bar.activeField) {
      return (
        <FilterValueEditor
          field={bar.activeField}
          values={bar.activeValues}
          query={bar.query}
          operator={bar.activeOperator}
          editors={editors}
          onBack={bar.backToFields}
          onChange={bar.applyValues}
          onCommit={bar.commitValues}
          onOperatorChange={bar.changeOperator}
        />
      );
    }

    return (
      <FilterFieldList entries={bar.fieldEntries} onSelect={bar.selectEntry} />
    );
  };

  return (
    <Popover
      isNonModal
      triggerRef={triggerRef}
      ref={popoverRef}
      isOpen={isOpen}
      onOpenChange={() => {}}
      placement="bottom start"
      className="w-72 max-w-[calc(100vw-2rem)] p-1.5"
    >
      <div onKeyDown={handleKeyDown}>{renderContent()}</div>
    </Popover>
  );
}
