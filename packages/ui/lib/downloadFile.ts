/**
 * Triggers a browser download for a URL. A cross-origin URL downloads only
 * when its server sends `Content-Disposition: attachment`; otherwise the
 * browser opens it.
 */
export function downloadFile(url: string, filename?: string): void {
  const link = document.createElement('a');
  link.href = url;
  if (filename) link.download = filename;
  link.rel = 'noopener noreferrer';
  document.body.appendChild(link);
  link.click();
  link.remove();
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  // Safari has not started reading the blob when click() returns.
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export function filenameFromUrl(url: string, fallback = 'image.png'): string {
  try {
    const path = new URL(url, window.location.href).pathname;
    const last = path.split('/').filter(Boolean).pop() || fallback;
    return last.includes('.') ? last : `${last}.png`;
  } catch {
    return fallback;
  }
}
