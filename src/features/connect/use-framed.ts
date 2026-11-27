import { useSyncExternalStore } from "react";

// A page does not move in or out of a frame while it lives: nothing to subscribe to.
function subscribe(): () => void {
  return () => {
    // Nothing to stop.
  };
}

function framed(): boolean {
  return window.top !== window.self;
}

/**
 * Whether this page is shown inside a frame of another page. GitHub Pages cannot send `frame-ancestors`, so the
 * consent page asks the browser itself and refuses to show its buttons in a frame, where a page could trick a tap.
 */
export function useFramed(): boolean {
  return useSyncExternalStore(subscribe, framed);
}
