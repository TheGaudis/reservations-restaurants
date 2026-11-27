/**
 * Ref callback for an item of a list that scrolls sideways: once the item is in the page, scrolls the list so that the
 * item starts it, after the list's `scroll-padding-inline-start`. Asked of the browser rather than set on
 * `scrollLeft`, so that the list's scroll snapping does not pull it back. `block: "nearest"` leaves the page where it
 * is while the list shows.
 */
export function revealSideways(item: HTMLElement | null): void {
  item?.scrollIntoView({ block: "nearest", inline: "start", behavior: "instant" });
}
