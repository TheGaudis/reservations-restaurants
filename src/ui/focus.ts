/**
 * A ref callback that moves the focus to its element, which needs `tabIndex={-1}`: a block that replaces what the
 * user just acted on is then read aloud. The page scrolls only when the element starts above the screen, and then
 * by its `scroll-margin-top`, so that the toast of the top bar does not cover it. Pass it while the focus should
 * move, `undefined` otherwise: React calls it when it mounts, or when it is passed again.
 */
export function focusInView(element: HTMLElement | null): void {
  if (element === null) return;
  element.focus({ preventScroll: true });
  if (element.getBoundingClientRect().top < 0) element.scrollIntoView({ block: "start" });
}
