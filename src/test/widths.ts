/**
 * The widths `element` takes on every animation frame for `ms` milliseconds after `act` runs, the width before it
 * first: what a transition does to a layout, frame by frame.
 */
export async function widthsDuring(
  element: Element,
  act: () => Promise<void>,
  ms = 800,
): Promise<number[]> {
  const widths = [element.getBoundingClientRect().width];
  let sampling = true;
  const sample = () => {
    widths.push(element.getBoundingClientRect().width);
    if (sampling) requestAnimationFrame(sample);
  };
  requestAnimationFrame(sample);
  await act();
  await new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
  sampling = false;
  return widths;
}

/** How far apart the widest and narrowest of `widths` are. */
export function spread(widths: readonly number[]): number {
  return Math.max(...widths) - Math.min(...widths);
}

/** What `read` returns on every animation frame for `ms` milliseconds after `act` runs, before it first. */
export async function framesDuring<T>(
  read: () => T,
  act: () => Promise<void>,
  ms = 800,
): Promise<T[]> {
  const frames = [read()];
  let sampling = true;
  const sample = () => {
    frames.push(read());
    if (sampling) requestAnimationFrame(sample);
  };
  requestAnimationFrame(sample);
  await act();
  await new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
  sampling = false;
  return frames;
}
