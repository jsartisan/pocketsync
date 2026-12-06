const TYPE_BY_EXTENSION: Record<string, string> = {
  heic: 'image/heic',
  heif: 'image/heif',
};

/**
 * Chrome types a picked or dropped file from the operating system's table,
 * and Windows and Linux map nothing to `.heic`, so an iPhone photo arrives
 * with an empty type. Fills the type in from the extension. A file that has a
 * type, or an extension not listed here, comes back as it was. The `File`
 * constructor cannot set `webkitRelativePath`, so the rebuilt file carries the
 * picked folder path as its own property.
 */
export function withFileType(file: File): File {
  if (file.type) return file;
  const extension = file.name.split('.').pop()?.toLowerCase() ?? '';
  const type = TYPE_BY_EXTENSION[extension];
  if (!type) return file;
  const typed = new File([file], file.name, {
    type,
    lastModified: file.lastModified,
  });
  return Object.defineProperty(typed, 'webkitRelativePath', {
    value: file.webkitRelativePath,
  });
}
