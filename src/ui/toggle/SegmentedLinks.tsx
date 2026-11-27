import { createLink } from "@tanstack/react-router";
import { useState } from "react";
import type { AnchorHTMLAttributes, ReactNode } from "react";

import { CheckIcon } from "@/ui/icons";
import { SegmentLabel } from "@/ui/SegmentLabel";

import segmented from "@/ui/segmented.module.css";
import styles from "@/ui/toggle/SegmentedLinks.module.css";

interface SegmentedLinksProps {
  /** Name of the group (« Jours affichés »), already formatted by `intl`. */
  "aria-label": string;
  /** `small`: 32 px, the filters of a list. */
  size?: "default" | "small" | undefined;
  /** Layout from the parent. */
  className?: string | undefined;
  /** The `SegmentLink`s, one per choice. */
  children: ReactNode;
}

/**
 * A choice kept in the URL, drawn as the segmented buttons of `ViewToggle`: a named group of links, the current one
 * marked with `aria-current`. Each can open in a new tab and shows where it leads.
 */
export function SegmentedLinks({
  "aria-label": ariaLabel,
  size = "default",
  className,
  children,
}: SegmentedLinksProps) {
  return (
    // A <fieldset> is a group (role "group"), named by aria-label.
    <fieldset
      aria-label={ariaLabel}
      data-size={size}
      className={className === undefined ? styles["group"] : `${styles["group"]} ${className}`}
    >
      {children}
    </fieldset>
  );
}

interface SegmentAnchorProps extends Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "children"> {
  /** The choice the URL holds now. */
  current: boolean;
  children: ReactNode;
}

function SegmentAnchor({ current, children, href, onClick, ...props }: SegmentAnchorProps) {
  // Segment chosen by this user: it bounces once, as a segment of `ViewToggle` does.
  const [popped, setPopped] = useState(false);
  return (
    <a
      {...props}
      href={href}
      // Which segment is current comes from the search params, not from the router's idea of an active link.
      aria-current={current ? "true" : undefined}
      data-pop={popped || undefined}
      className={styles["segment"]}
      onClick={(event) => {
        onClick?.(event);
        setPopped(true);
      }}
    >
      <span className={segmented["check"]} aria-hidden="true">
        <CheckIcon />
      </span>
      <SegmentLabel>{children}</SegmentLabel>
    </a>
  );
}

/** One segment of `SegmentedLinks`: a router `<Link>`, `current` when the URL holds its choice. */
export const SegmentLink = createLink(SegmentAnchor);
