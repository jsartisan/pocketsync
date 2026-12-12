/** What to call the machine Pokketsync runs on, as in "On this Mac". */
export function thisDeviceName() {
  const agent = navigator.userAgent;
  if (/Android/i.test(agent)) return 'phone';
  if (/Mac/i.test(agent)) return 'Mac';
  if (/Windows/i.test(agent)) return 'PC';
  return 'computer';
}
