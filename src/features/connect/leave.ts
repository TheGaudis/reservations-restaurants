/** Leaves the site for the agent's address. Its own module, so that a test can replace it. */
export function leaveFor(url: string): void {
  window.location.assign(url);
}
