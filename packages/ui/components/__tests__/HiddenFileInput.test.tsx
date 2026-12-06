import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render } from '@testing-library/react';

import { HiddenFileInput } from '../HiddenFileInput';

function renderInput(props: Partial<Parameters<typeof HiddenFileInput>[0]>) {
  const onSelect = vi.fn();
  const { container } = render(
    <HiddenFileInput onSelect={onSelect} {...props} />,
  );
  const input = container.querySelector('input');
  if (!input) throw new Error('no input rendered');
  return { input, onSelect };
}

function pick(input: HTMLInputElement, files: File[]) {
  Object.defineProperty(input, 'files', { value: files, configurable: true });
  fireEvent.change(input);
}

describe('HiddenFileInput', () => {
  it('renders a hidden file input with the given attributes', () => {
    const { input } = renderInput({ accept: 'image/*', multiple: true });

    expect(input).toHaveAttribute('type', 'file');
    expect(input).not.toBeVisible();
    expect(input).toHaveAttribute('accept', 'image/*');
    expect(input.multiple).toBe(true);
    expect(input).not.toHaveAttribute('webkitdirectory');
  });

  it('picks a folder when directory is set', () => {
    const { input } = renderInput({ directory: true });

    expect(input).toHaveAttribute('webkitdirectory', '');
  });

  it('hands every picked file to onSelect as an array', () => {
    const { input, onSelect } = renderInput({ multiple: true });
    const files = [new File(['a'], 'a.png'), new File(['b'], 'b.png')];

    pick(input, files);

    expect(onSelect).toHaveBeenCalledExactlyOnceWith(files);
  });

  it('clears its value so the same file can be picked again', () => {
    const { input, onSelect } = renderInput({});
    const file = new File(['a'], 'a.png');
    const value = vi.spyOn(input, 'value', 'set');

    pick(input, [file]);
    pick(input, [file]);

    expect(value).toHaveBeenCalledWith('');
    expect(onSelect).toHaveBeenCalledTimes(2);
  });

  it('does not call onSelect when nothing was picked', () => {
    const { input, onSelect } = renderInput({});

    pick(input, []);

    expect(onSelect).not.toHaveBeenCalled();
  });
});
