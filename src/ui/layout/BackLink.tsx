import { createLink } from "@tanstack/react-router";
import type { AnchorHTMLAttributes, ReactNode } from "react";

import { ChevronPrevIcon } from "@/ui/icons";

import styles from "@/ui/layout/BackLink.module.css";

interface BackAnchorProps extends Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "children"> {
  /**
   * The text names the context of the page (its day and restaurant) rather than a place: the title of the browser
   * tab takes it, as it takes the line above a title.
   */
  context?: boolean | undefined;
  children: ReactNode;
}

function BackAnchor({ context = false, className, children, ...props }: BackAnchorProps) {
  return (
    <a
      {...props}
      className={className === undefined ? styles["back"] : `${styles["back"]} ${className}`}
    >
      <ChevronPrevIcon />
      <span className={styles["text"]} data-page-context={context || undefined}>
        {children}
      </span>
    </a>
  );
}

/** At the top of a page, the way back up to the page it is reached from, named by where it leads. */
export const BackLink = createLink(BackAnchor);
