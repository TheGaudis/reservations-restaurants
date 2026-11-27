import styles from "@/ui/feedback/Skeleton.module.css";

export interface SkeletonProps {
  /**
   * `line` 14 px, `title` 32 px, `card` 120 px; `fill`: the height of its container, which sizes it like what it
   * stands for.
   */
  shape?: "line" | "title" | "card" | "fill" | undefined;
  /** Width of a line or a title, as a share of its container (« 40% »); full width otherwise. */
  width?: `${number}%` | undefined;
  /** Load failure: the shimmer stops. */
  still?: boolean | undefined;
}

/**
 * Grey shape that stands for content still loading. Hidden from assistive technologies: the
 * container says that the page is loading (`aria-busy`), never a « Chargement » text.
 */
export function Skeleton({ shape = "line", width, still = false }: SkeletonProps) {
  return (
    <span
      className={styles["skeleton"]}
      data-shape={shape}
      data-still={still || undefined}
      style={width === undefined ? undefined : { width }}
      aria-hidden="true"
    />
  );
}
