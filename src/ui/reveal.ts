/**
 * Ref callback for an item of a list that scrolls sideways (its parent): when the item is not already whole in view
 * between the list's `scroll-padding-inline` (fades at its edges, say), scrolls the list so that the item starts it,
 * after that padding. An item already in view leaves the list where the user put it, so that the card just tapped
 * does not move under the finger.
 *
 * Only the list moves: `scrollIntoView` would scroll the page too when the list is partly off screen. React calls a
 * ref callback again only when it moves to another item, not on every render, so a refetch never pulls the list back.
 */
export function revealSideways(item: HTMLElement | null): void {
  const list = item?.parentElement;
  if (item === null || list === null || list === undefined) return;
  const style = getComputedStyle(list);
  // `auto` when unset: no padding.
  const start = Number.parseFloat(style.scrollPaddingInlineStart) || 0;
  const end = Number.parseFloat(style.scrollPaddingInlineEnd) || 0;
  const offset =
    item.getBoundingClientRect().left - list.getBoundingClientRect().left - list.clientLeft;
  const whole = offset >= start && offset + item.offsetWidth <= list.clientWidth - end;
  if (!whole) list.scrollTo({ left: list.scrollLeft + offset - start, behavior: "instant" });
}
