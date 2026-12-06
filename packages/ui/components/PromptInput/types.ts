/** Matches the AI SDK's `FileUIPart`, so its parts pass straight in and out. */
export interface PromptInputFile {
  type: 'file';
  mediaType: string;
  filename?: string;
  url: string;
}

/** Matches the AI SDK's `ChatStatus`. */
export type PromptInputStatus = 'submitted' | 'streaming' | 'ready' | 'error';
