import { WorkspaceLink as Link } from "../../../features/workspaces/navigation";
import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ReactNode } from "react";
import Icon from "./icons";
import type { IconName } from "./icons";
import styles from "./segmented-control.module.css";

export function SegmentedControl({ label, children, className }: { label: string; children: ReactNode; className?: string }) {
  return <div role="group" aria-label={label} className={[styles.control, className].filter(Boolean).join(" ")}>{children}</div>;
}

type ItemProps = {
  active?: boolean;
  label: string;
  icon: IconName;
  iconOnly?: boolean;
} & (ButtonHTMLAttributes<HTMLButtonElement> & { href?: never } | AnchorHTMLAttributes<HTMLAnchorElement> & { href: string });

export function SegmentedControlItem({ active = false, label, icon, iconOnly = false, className, ...props }: ItemProps) {
  const classes = [styles.item, active && styles.active, iconOnly && styles.iconOnly, className].filter(Boolean).join(" ");
  const content = <><Icon name={icon} size={18} /><span className={iconOnly ? styles.srOnly : undefined}>{label}</span></>;
  if (typeof props.href === "string") return <Link {...props} className={classes} aria-current={active ? "page" : undefined}>{content}</Link>;
  return <button type="button" {...props} className={classes} aria-pressed={active} title={iconOnly ? label : undefined}>{content}</button>;
}
