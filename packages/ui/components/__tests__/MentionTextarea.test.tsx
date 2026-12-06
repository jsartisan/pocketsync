import { describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';

import { MentionTextarea } from '../MentionTextarea/MentionTextarea';
import { MENTION_CHIP_CLASS } from '../MentionTextarea/mention-chip';

const MENTIONS = [{ id: 'subject', label: 'Subject' }];

function renderTextarea(value: string) {
  const onChange = vi.fn();
  const view = render(
    <MentionTextarea value={value} onChange={onChange} mentions={MENTIONS} />,
  );
  const editable = () =>
    view.container.querySelector<HTMLElement>('[contenteditable]')!;
  return {
    editable,
    setValue: (next: string) =>
      view.rerender(
        <MentionTextarea
          value={next}
          onChange={onChange}
          mentions={MENTIONS}
        />,
      ),
  };
}

describe('MentionTextarea', () => {
  it('shows the initial value with mentions as chips', () => {
    const { editable } = renderTextarea('A photo of {{subject}}');

    expect(editable().textContent).toBe('A photo of @Subject');
  });

  it('takes a value set from outside, such as a reset', () => {
    const { editable, setValue } = renderTextarea('first draft');

    setValue('');
    expect(editable().textContent).toBe('');

    setValue('prefilled {{subject}}');
    expect(editable().textContent).toBe('prefilled @Subject');
  });

  it('shows a renamed mention while the value stays the same', () => {
    const props = { value: 'A photo of {{subject}}', onChange: vi.fn() };
    const view = render(<MentionTextarea {...props} mentions={MENTIONS} />);

    view.rerender(
      <MentionTextarea
        {...props}
        mentions={[{ id: 'subject', label: 'Hero' }]}
      />,
    );

    expect(view.container.querySelector('[contenteditable]')!.textContent).toBe(
      'A photo of @Hero',
    );
  });

  it('is a textbox named by its placeholder that follows the disabled prop', () => {
    const props = {
      value: '',
      onChange: vi.fn(),
      mentions: MENTIONS,
      placeholder: 'Describe the shot',
    };
    const view = render(<MentionTextarea {...props} />);
    const box = () =>
      screen.getByRole('textbox', { name: 'Describe the shot' });

    expect(box()).not.toHaveAttribute('aria-disabled');

    view.rerender(<MentionTextarea {...props} disabled />);
    expect(box()).toHaveAttribute('aria-disabled', 'true');

    view.rerender(<MentionTextarea {...props} />);
    expect(box()).not.toHaveAttribute('aria-disabled');
  });

  it('shows and is named by the latest placeholder', () => {
    const props = { value: '', onChange: vi.fn(), mentions: MENTIONS };
    const view = render(
      <MentionTextarea {...props} placeholder="Describe shot 4" />,
    );

    view.rerender(<MentionTextarea {...props} placeholder="Describe shot 3" />);

    const box = screen.getByRole('textbox', { name: 'Describe shot 3' });
    expect(box.querySelector('[data-placeholder]')).toHaveAttribute(
      'data-placeholder',
      'Describe shot 3',
    );
  });

  it('leaves the text alone while the user is typing in it', () => {
    const { editable, setValue } = renderTextarea('typing here');

    act(() => {
      fireEvent.focus(editable());
    });
    setValue('changed elsewhere');

    expect(editable().textContent).toBe('typing here');
  });

  it('draws a mention as a chip with its trigger and label, without deprecation warnings', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const view = render(
      <MentionTextarea
        value="A photo of {{subject}}"
        onChange={vi.fn()}
        mentions={MENTIONS}
        trigger="#"
      />,
    );

    const chip = view.container.querySelector('[data-type="mention"]');
    expect(chip).toHaveTextContent('#Subject');
    expect(chip).toHaveAttribute('data-id', 'subject');
    expect(chip).toHaveClass(...MENTION_CHIP_CLASS.split(' '));
    expect(warn).not.toHaveBeenCalledWith(
      expect.stringContaining('renderLabel is deprecated'),
    );
    warn.mockRestore();
  });

  it('breaks the line on Shift+Enter and submits on Enter when it has onSubmit', () => {
    // ProseMirror measures the caret to scroll it into view; jsdom lays nothing out.
    Range.prototype.getClientRects = () => [] as unknown as DOMRectList;
    Range.prototype.getBoundingClientRect = () => new DOMRect();
    const onChange = vi.fn();
    const onSubmit = vi.fn();
    const view = render(
      <MentionTextarea
        value="one"
        onChange={onChange}
        onSubmit={onSubmit}
        mentions={MENTIONS}
        autoFocus
      />,
    );
    const editable = view.container.querySelector('[contenteditable]')!;

    fireEvent.keyDown(editable, { key: 'Enter', shiftKey: true });
    expect(onChange).toHaveBeenLastCalledWith('one\n');
    expect(onSubmit).not.toHaveBeenCalled();

    fireEvent.keyDown(editable, { key: 'Enter' });
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });
});
