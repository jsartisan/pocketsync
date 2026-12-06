interface ImportMeta {
  readonly env?: {
    readonly DEV: boolean;
    readonly PROD: boolean;
    readonly MODE: string;
    [key: string]: unknown;
  };
}
