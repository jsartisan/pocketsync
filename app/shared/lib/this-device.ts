/** Android lends drives to apps through the folder picker, so no event says when one comes back. */
export const announcesDriveChanges = () => !/Android/i.test(navigator.userAgent);

/** What to call the machine Pocketsync runs on, as in "On this Mac". */
export function thisDeviceName() {
  const agent = navigator.userAgent;
  if (/Android/i.test(agent)) return 'phone';
  if (/Mac/i.test(agent)) return 'Mac';
  if (/Windows/i.test(agent)) return 'PC';
  return 'computer';
}

/** Android has no file manager to open a folder in, so paths there stay plain text. */
export const canRevealInFolder = () => !/Android/i.test(navigator.userAgent);

/** What the system file manager is called, as in "Show in Finder". */
export function fileManagerName() {
  const agent = navigator.userAgent;
  if (/Mac/i.test(agent)) return 'Finder';
  if (/Windows/i.test(agent)) return 'Explorer';
  return 'folder';
}
