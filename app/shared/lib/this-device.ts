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
