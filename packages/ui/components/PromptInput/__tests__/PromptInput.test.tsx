import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  PromptInput,
  PromptInputBody,
  usePromptInputAttachments,
  type PromptInputProps,
} from '../PromptInput';
import {
  PromptInputAttachButton,
  PromptInputAttachment,
  PromptInputAttachments,
} from '../PromptInputAttachments';
import {
  PromptInputFooter,
  PromptInputSubmit,
  PromptInputTools,
} from '../PromptInputFooter';
import { PromptInputTextarea } from '../PromptInputTextarea';

class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}

function Composer(props: Partial<PromptInputProps>) {
  return (
    <PromptInput onSubmit={vi.fn()} {...props}>
      <PromptInputBody>
        <PromptInputAttachments>
          {(attachment) => <PromptInputAttachment data={attachment} />}
        </PromptInputAttachments>
        <PromptInputTextarea aria-label="Prompt" />
      </PromptInputBody>
      <PromptInputFooter>
        <PromptInputTools>
          <PromptInputAttachButton />
        </PromptInputTools>
        <PromptInputSubmit />
      </PromptInputFooter>
    </PromptInput>
  );
}

const textarea = () =>
  screen.getByRole('textbox', { name: 'Prompt' }) as HTMLTextAreaElement;
const fileInput = () =>
  screen.getByLabelText('Upload files') as HTMLInputElement;
const removeButtons = () =>
  screen.queryAllByRole('button', { name: 'Remove attachment' });

const png = (name = 'cat.png', size = 4) =>
  new File(['x'.repeat(size)], name, { type: 'image/png' });
const pdf = (name = 'notes.pdf') =>
  new File(['%PDF'], name, { type: 'application/pdf' });
const text = (name: string) => new File(['hi'], name, { type: 'text/plain' });

function pick(...files: File[]) {
  fireEvent.change(fileInput(), { target: { files } });
}

function type(value: string) {
  fireEvent.change(textarea(), { target: { value } });
}

describe('PromptInput', () => {
  let blobCount = 0;
  const createObjectURL = vi.fn((file: Blob) => {
    blobCount += 1;
    return `blob:test/${(file as File).name}-${blobCount}`;
  });
  const revokeObjectURL = vi.fn();

  beforeEach(() => {
    blobCount = 0;
    createObjectURL.mockClear();
    revokeObjectURL.mockClear();
    URL.createObjectURL = createObjectURL;
    URL.revokeObjectURL = revokeObjectURL;
    vi.stubGlobal('ResizeObserver', ResizeObserverStub);
    // The submit path reads each blob: URL back as a data URL. A jsdom Blob is
    // what jsdom's FileReader accepts, so fetch hands one back.
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => ({
        blob: async () => new Blob([`body of ${url}`], { type: 'image/png' }),
      })),
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  describe('submitting text', () => {
    it('sends the typed text on Enter and empties the box', async () => {
      const onSubmit = vi.fn();
      render(<Composer onSubmit={onSubmit} />);

      type('a sunny beach');
      fireEvent.keyDown(textarea(), { key: 'Enter' });

      await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
      expect(onSubmit.mock.calls[0][0]).toEqual({
        text: 'a sunny beach',
        files: [],
      });
      expect(textarea().value).toBe('');
    });

    it('sends through the submit button too', async () => {
      const onSubmit = vi.fn();
      render(<Composer onSubmit={onSubmit} />);

      type('hello');
      fireEvent.click(screen.getByRole('button', { name: 'Submit' }));

      await waitFor(() =>
        expect(onSubmit).toHaveBeenCalledWith(
          { text: 'hello', files: [] },
          expect.anything(),
        ),
      );
    });

    it('keeps Shift+Enter and composing Enter as newlines, not sends', async () => {
      const onSubmit = vi.fn();
      render(<Composer onSubmit={onSubmit} />);

      type('line one');
      fireEvent.keyDown(textarea(), { key: 'Enter', shiftKey: true });
      fireEvent.compositionStart(textarea());
      fireEvent.keyDown(textarea(), { key: 'Enter' });
      await act(async () => {});

      expect(onSubmit).not.toHaveBeenCalled();
      expect(textarea().value).toBe('line one');
    });

    it('keeps the draft when an async onSubmit rejects, and clears it when it resolves', async () => {
      const onSubmit = vi
        .fn<PromptInputProps['onSubmit']>()
        .mockRejectedValueOnce(new Error('offline'))
        .mockResolvedValueOnce(undefined);
      render(<Composer onSubmit={onSubmit} />);

      type('try again');
      fireEvent.keyDown(textarea(), { key: 'Enter' });
      await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
      await act(async () => {});
      expect(textarea().value).toBe('try again');

      fireEvent.keyDown(textarea(), { key: 'Enter' });
      await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(2));
      await waitFor(() => expect(textarea().value).toBe(''));
    });

    it('keeps the draft when onSubmit throws synchronously', async () => {
      const onSubmit = vi.fn(() => {
        throw new Error('nope');
      });
      render(<Composer onSubmit={onSubmit} />);

      type('stay');
      fireEvent.keyDown(textarea(), { key: 'Enter' });
      await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
      await act(async () => {});

      expect(textarea().value).toBe('stay');
    });
  });

  describe('attachments', () => {
    it('attaches picked files and sends them as data URLs, then clears them', async () => {
      const onSubmit = vi.fn();
      render(<Composer onSubmit={onSubmit} />);

      pick(png('cat.png'), pdf('notes.pdf'));

      expect(screen.getByRole('img', { name: 'cat.png' })).toBeInTheDocument();
      expect(screen.getByText('notes.pdf')).toBeInTheDocument();
      expect(removeButtons()).toHaveLength(2);

      type('look');
      fireEvent.keyDown(textarea(), { key: 'Enter' });

      await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
      const { text, files } = onSubmit.mock.calls[0][0];
      expect(text).toBe('look');
      expect(files).toEqual([
        {
          type: 'file',
          url: expect.stringMatching(/^data:image\/png;base64,/),
          mediaType: 'image/png',
          filename: 'cat.png',
        },
        {
          type: 'file',
          url: expect.stringMatching(/^data:image\/png;base64,/),
          mediaType: 'application/pdf',
          filename: 'notes.pdf',
        },
      ]);
      expect(files[0]).not.toHaveProperty('id');
      await waitFor(() => expect(removeButtons()).toHaveLength(0));
      expect(revokeObjectURL).toHaveBeenCalledWith('blob:test/cat.png-1');
      expect(revokeObjectURL).toHaveBeenCalledWith('blob:test/notes.pdf-2');
    });

    it('reports a read error and does not submit when an attachment cannot be read back', async () => {
      vi.stubGlobal(
        'fetch',
        vi.fn(async () => {
          throw new Error('gone');
        }),
      );
      const onSubmit = vi.fn();
      const onError = vi.fn();
      render(<Composer onSubmit={onSubmit} onError={onError} />);

      pick(png());
      type('look');
      fireEvent.keyDown(textarea(), { key: 'Enter' });

      await waitFor(() =>
        expect(onError).toHaveBeenCalledWith({
          code: 'read',
          message: 'Error: gone',
        }),
      );
      expect(onSubmit).not.toHaveBeenCalled();
      expect(removeButtons()).toHaveLength(1);
      expect(textarea().value).toBe('look');
    });

    it('removes one attachment from its remove button and revokes its URL', () => {
      render(<Composer />);
      pick(png('a.png'), png('b.png'));

      fireEvent.click(removeButtons()[0]);

      expect(screen.queryByRole('img', { name: 'a.png' })).toBeNull();
      expect(screen.getByRole('img', { name: 'b.png' })).toBeInTheDocument();
      expect(revokeObjectURL).toHaveBeenCalledWith('blob:test/a.png-1');
      expect(revokeObjectURL).not.toHaveBeenCalledWith('blob:test/b.png-2');
    });

    it('removes the last attachment on Backspace in an empty box only', () => {
      render(<Composer />);
      pick(png('a.png'), png('b.png'));

      type('x');
      fireEvent.keyDown(textarea(), { key: 'Backspace' });
      expect(removeButtons()).toHaveLength(2);

      type('');
      fireEvent.keyDown(textarea(), { key: 'Backspace' });
      expect(screen.queryByRole('img', { name: 'b.png' })).toBeNull();
      expect(screen.getByRole('img', { name: 'a.png' })).toBeInTheDocument();
    });

    it('attaches files pasted into the box', () => {
      render(<Composer />);
      const file = png('pasted.png');

      fireEvent.paste(textarea(), {
        clipboardData: {
          items: [
            { kind: 'string', getAsFile: () => null },
            { kind: 'file', getAsFile: () => file },
          ],
        },
      });

      expect(
        screen.getByRole('img', { name: 'pasted.png' }),
      ).toBeInTheDocument();
    });

    it('attaches files dropped on the form', () => {
      const { container } = render(<Composer />);
      const form = container.querySelector('form')!;

      fireEvent.drop(form, {
        dataTransfer: { types: ['Files'], files: [png('dropped.png')] },
      });

      expect(
        screen.getByRole('img', { name: 'dropped.png' }),
      ).toBeInTheDocument();
    });

    it('takes document-wide drops only with globalDrop', () => {
      const { rerender } = render(<Composer />);
      fireEvent.drop(document, {
        dataTransfer: { types: ['Files'], files: [png('outside.png')] },
      });
      expect(removeButtons()).toHaveLength(0);

      rerender(<Composer globalDrop />);
      fireEvent.drop(document, {
        dataTransfer: { types: ['Files'], files: [png('outside.png')] },
      });
      expect(
        screen.getByRole('img', { name: 'outside.png' }),
      ).toBeInTheDocument();
    });

    it('opens the file dialog from the attach button', () => {
      const click = vi.spyOn(HTMLInputElement.prototype, 'click');
      render(<Composer />);

      fireEvent.click(screen.getByRole('button', { name: 'Attach images' }));

      expect(click).toHaveBeenCalledTimes(1);
      expect(click.mock.contexts[0]).toBe(fileInput());
    });

    it('empties the hidden input after every pick', () => {
      render(<Composer />);
      const valueSetter = vi.spyOn(fileInput(), 'value', 'set');

      pick(png());

      expect(valueSetter).toHaveBeenCalledWith('');
    });

    it('revokes every local blob URL on unmount', () => {
      const { unmount } = render(<Composer />);
      pick(png('a.png'), png('b.png'));

      unmount();

      expect(revokeObjectURL).toHaveBeenCalledWith('blob:test/a.png-1');
      expect(revokeObjectURL).toHaveBeenCalledWith('blob:test/b.png-2');
    });
  });

  describe('attachment limits', () => {
    it('rejects files outside an image/* accept list', () => {
      const onError = vi.fn();
      render(<Composer accept="image/*" onError={onError} />);

      pick(pdf());

      expect(onError).toHaveBeenCalledWith({
        code: 'accept',
        message: 'No files match the accepted types.',
      });
      expect(removeButtons()).toHaveLength(0);
    });

    it('keeps the matching files from a mixed pick', () => {
      const onError = vi.fn();
      render(<Composer accept="image/*" onError={onError} />);

      pick(pdf(), png('ok.png'));

      expect(onError).not.toHaveBeenCalled();
      expect(removeButtons()).toHaveLength(1);
      expect(screen.getByRole('img', { name: 'ok.png' })).toBeInTheDocument();
    });

    it('takes every type a comma-separated accept list names', () => {
      const onError = vi.fn();
      render(<Composer accept="image/*, application/pdf" onError={onError} />);

      pick(pdf('board.pdf'), png('ok.png'), text('notes.txt'));

      expect(onError).not.toHaveBeenCalled();
      expect(removeButtons()).toHaveLength(2);
      expect(screen.getByText('board.pdf')).toBeInTheDocument();
      expect(screen.queryByText('notes.txt')).not.toBeInTheDocument();
    });

    it('matches an extension in the accept list by the file name', () => {
      const onError = vi.fn();
      render(<Composer accept=".PDF" onError={onError} />);

      pick(text('board.pdf'), text('notes.txt'));

      expect(removeButtons()).toHaveLength(1);
      expect(screen.getByText('board.pdf')).toBeInTheDocument();
    });

    it('rejects a pick where every file is over maxFileSize', () => {
      const onError = vi.fn();
      render(<Composer maxFileSize={3} onError={onError} />);

      pick(png('big.png', 10));

      expect(onError).toHaveBeenCalledWith({
        code: 'max_file_size',
        message: 'All files exceed the maximum size.',
      });
      expect(removeButtons()).toHaveLength(0);
    });

    it('drops only the oversized files from a mixed pick', () => {
      const onError = vi.fn();
      render(<Composer maxFileSize={3} onError={onError} />);

      pick(png('big.png', 10), png('small.png', 2));

      expect(onError).not.toHaveBeenCalled();
      expect(
        screen.getByRole('img', { name: 'small.png' }),
      ).toBeInTheDocument();
      expect(screen.queryByRole('img', { name: 'big.png' })).toBeNull();
    });

    it('caps attachments at maxFiles and reports the overflow', () => {
      const onError = vi.fn();
      render(<Composer maxFiles={2} onError={onError} />);

      pick(png('a.png'));
      pick(png('b.png'), png('c.png'));

      expect(onError).toHaveBeenCalledWith({
        code: 'max_files',
        message: 'Too many files. Some were not added.',
      });
      expect(screen.getByRole('img', { name: 'a.png' })).toBeInTheDocument();
      expect(screen.getByRole('img', { name: 'b.png' })).toBeInTheDocument();
      expect(screen.queryByRole('img', { name: 'c.png' })).toBeNull();
    });
  });

  it('throws a pointed error when the attachments are read outside a PromptInput', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    function Orphan() {
      usePromptInputAttachments();
      return null;
    }

    expect(() => render(<Orphan />)).toThrow(
      'usePromptInputAttachments must be used within a PromptInput',
    );
  });
});
