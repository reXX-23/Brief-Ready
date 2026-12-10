import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ReactNode } from "react";
import styles from "./button.module.css";

type SharedProps = {
  variant?: "primary" | "secondary" | "circle" | "login" | "text";
  children?: ReactNode;
  className?: string;
};

export type ButtonProps = SharedProps & (
  | (ButtonHTMLAttributes<HTMLButtonElement> & { href?: never })
  | (AnchorHTMLAttributes<HTMLAnchorElement> & { href: string })
);

export function Button({ variant = "primary", className, ...props }: ButtonProps) {
  const classes = [styles.button, styles[variant], className].filter(Boolean).join(" ");

  if (typeof props.href === "string") {
    return <a {...props} className={classes} />;
  }

  return <button type="button" {...props} className={classes} />;
}
