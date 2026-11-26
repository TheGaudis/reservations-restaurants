import { createLink } from "@tanstack/react-router";
import type { AnchorHTMLAttributes, ReactNode } from "react";

import type { ButtonSize } from "@/ui/button/Button";

import styles from "@/ui/button/Button.module.css";

interface ButtonAnchorProps extends Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "children"> {
  variant?: "neutral" | "primary" | "ghost" | "danger" | undefined;
  size?: ButtonSize | undefined;
  children: ReactNode;
}

function ButtonAnchor({
  variant = "neutral",
  size = "default",
  className,
  children,
  ...props
}: ButtonAnchorProps) {
  return (
    <a
      {...props}
      data-variant={variant}
      data-size={size}
      className={className === undefined ? styles["button"] : `${styles["button"]} ${className}`}
    >
      {children}
    </a>
  );
}

/** A router `<Link>` drawn as a `Button`: a navigation that reads as the action of its card. */
export const ButtonLink = createLink(ButtonAnchor);
