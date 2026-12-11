import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ReactNode } from "react";
import Link from "next/link";
import styles from "./button.module.css";

type SharedProps = {
  variant?: "primary" | "secondary" | "circle" | "login" | "text";
  shape?: "default" | "pill";
  children?: ReactNode;
  className?: string;
};

export type ButtonProps = SharedProps & (
  | (ButtonHTMLAttributes<HTMLButtonElement> & { href?: never })
  | (AnchorHTMLAttributes<HTMLAnchorElement> & { href: string })
);

export function Button({ variant = "primary", shape = "default", className, ...props }: ButtonProps) {
  const classes = [styles.button, styles[variant], shape === "pill" && styles.pill, className].filter(Boolean).join(" ");

  if (typeof props.href === "string") {
    if (props.href.startsWith("/")) return <Link {...props} className={classes} />;
    return <a {...props} className={classes} />;
  }

  return <button type="button" {...props} className={classes} />;
}
