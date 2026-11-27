/**
 * What a finger meets on a phone, measured with `document.elementFromPoint` the way a tap is resolved: an invisible
 * extension, an overlapping neighbour or a covering element shows here, as it would under a thumb.
 */

const INTERACTIVE =
  "a[href], button, input:not([type=hidden]), select, textarea, summary, [role=button], [role=link], [role=radio], [role=checkbox], [role=tab], [role=switch]";

/** Apple and WCAG 2.5.5 ask 44 × 44 CSS px for a target a finger aims at. */
const MIN_TAP = 44;

export interface TapArea {
  name: string;
  /** Width and height, in CSS px, of what a tap reaches on the lines through the element's centre. */
  width: number;
  height: number;
  /** Share of the element's own box (0 to 1) where a tap reaches another target. */
  lost: number;
  /** The targets a tap reaches instead. */
  to: string[];
}

/** The native input that Base UI keeps for the form behind a control it draws: hidden from people and from tabbing. */
function behindDrawnControl(element: Element): boolean {
  return (
    element.getAttribute("aria-hidden") === "true" && element.getAttribute("tabindex") === "-1"
  );
}

function shown(element: Element): boolean {
  const box = element.getBoundingClientRect();
  return (
    box.width > 0 &&
    box.height > 0 &&
    !behindDrawnControl(element) &&
    element.checkVisibility({ contentVisibilityAuto: true, visibilityProperty: true })
  );
}

/**
 * The target a tap at this point activates: the interactive element around it, or the control of its label (the
 * drawn one, rather than the native input behind it).
 */
function targetAt(x: number, y: number): Element | null {
  let node = document.elementFromPoint(x, y);
  while (node !== null && node !== document.documentElement) {
    if (node.matches(INTERACTIVE) && shown(node)) return node;
    if (node instanceof HTMLLabelElement) {
      const control =
        node.querySelector("[role=radio], [role=checkbox]") ??
        node.control ??
        node.querySelector("input, select");
      if (control !== null && shown(control)) return control;
    }
    node = node.parentElement;
  }
  return null;
}

/** The accessible name, roughly; a field is named by its label, or by its kind when it has none. */
function nameOf(element: Element): string {
  const labelledBy = element.getAttribute("aria-labelledby");
  const labels =
    "labels" in element && element.labels instanceof NodeList ? [...element.labels] : [];
  const named =
    element.getAttribute("aria-label") ??
    (labelledBy === null ? null : document.getElementById(labelledBy)?.textContent) ??
    (labels.length > 0 ? labels.map((label) => label.textContent).join(" ") : element.textContent);
  const name = named.replaceAll(/\s+/gu, " ").trim().slice(0, 60);
  if (name !== "") return name;
  const type = element.getAttribute("type");
  return `<${element.localName}${type === null ? "" : ` type=${type}`}>`;
}

/** How far from `from`, by steps of 1 px along `step`, taps still reach `element`, within `limit` px. */
function reach(element: Element, from: [number, number], step: [number, number], limit: number) {
  let distance = 0;
  while (distance < limit) {
    const x = from[0] + step[0] * (distance + 1);
    const y = from[1] + step[1] * (distance + 1);
    if (x < 0 || y < 0 || x >= innerWidth || y >= innerHeight || targetAt(x, y) !== element) break;
    distance++;
  }
  return distance;
}

/**
 * The tap area of every visible interactive element inside `root`, each scrolled into view first (a sideways list
 * scrolls too). Measured at the viewport the test set.
 */
function tapAreas(root: Element): TapArea[] {
  const areas: TapArea[] = [];
  for (const element of root.querySelectorAll(INTERACTIVE)) {
    if (!shown(element)) continue;
    element.scrollIntoView({ block: "center", inline: "center", behavior: "instant" });
    const box = element.getBoundingClientRect();
    const centre: [number, number] = [box.left + box.width / 2, box.top + box.height / 2];
    const reached = targetAt(...centre) === element;
    const limit = Math.max(box.width, box.height) + MIN_TAP;
    const width = reached
      ? reach(element, centre, [-1, 0], limit) + reach(element, centre, [1, 0], limit) + 1
      : 0;
    const height = reached
      ? reach(element, centre, [0, -1], limit) + reach(element, centre, [0, 1], limit) + 1
      : 0;
    let inside = 0;
    let lost = 0;
    const to = new Set<string>();
    for (let y = box.top + 1; y < box.bottom - 1; y += 4) {
      for (let x = box.left + 1; x < box.right - 1; x += 4) {
        if (x >= innerWidth || y >= innerHeight || x < 0 || y < 0) continue;
        inside++;
        const target = targetAt(x, y);
        if (target !== null && target !== element && !element.contains(target)) {
          lost++;
          to.add(nameOf(target));
        }
      }
    }
    areas.push({
      name: nameOf(element),
      width,
      height,
      lost: inside === 0 ? 0 : lost / inside,
      to: [...to],
    });
  }
  return areas;
}

/** The targets inside `root` smaller than `MIN_TAP` either way, or losing part of their box to a neighbour. */
export function badTapAreas(root: Element): TapArea[] {
  return tapAreas(root).filter(
    (area) => area.width < MIN_TAP || area.height < MIN_TAP || area.lost > 0,
  );
}

/** The links and buttons inside `root` that `element` (a toast, a floating bar) covers, even in part. */
export function targetsUnder(element: Element, root: Element): string[] {
  const over = element.getBoundingClientRect();
  return [...root.querySelectorAll("a[href], button")].flatMap((target) => {
    const box = target.getBoundingClientRect();
    const covered =
      shown(target) &&
      box.right > over.left &&
      box.left < over.right &&
      box.bottom > over.top &&
      box.top < over.bottom;
    return covered ? [nameOf(target)] : [];
  });
}

/** How many CSS px the page scrolls sideways: on a phone, any is felt as a wobble. */
export function pageOverflowX(): number {
  return Math.max(0, document.documentElement.scrollWidth - document.documentElement.clientWidth);
}
