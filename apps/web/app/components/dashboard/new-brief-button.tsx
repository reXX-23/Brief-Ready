import type { ButtonHTMLAttributes } from "react";
import Icon from "./icons";
import styles from "./new-brief-button.module.css";

type NewBriefButtonProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children"> & {
  label?: string;
  compact?: boolean;
  iconOnly?: boolean;
};

export default function NewBriefButton({ label = "New brief", compact = false, iconOnly = false, className, type = "button", ...props }: NewBriefButtonProps) {
  return <button type={type} className={[styles.button, compact && styles.compact, iconOnly && styles.circle, className].filter(Boolean).join(" ")} aria-label={label} title={iconOnly ? label : undefined} {...props}>
    <Icon name={iconOnly ? "arrow" : "plus"} size={iconOnly ? 20 : 17} />
    {!iconOnly && <span>{label}</span>}
  </button>;
}
