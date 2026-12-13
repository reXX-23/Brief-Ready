import {
  cloneElement,
  useEffect,
  useId,
  useRef,
  type ButtonHTMLAttributes,
  type ReactElement,
  type ReactNode,
} from "react";
import Icon from "../../../app/components/shared/icons";

export function ReviewButton({
  secondary = false,
  danger = false,
  className = "",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  secondary?: boolean;
  danger?: boolean;
}) {
  return (
    <button
      type="button"
      {...props}
      className={`br-button ${secondary ? "br-button-secondary" : ""} ${danger ? "br-button-danger" : ""} ${className}`}
    />
  );
}

export function ReviewPill({
  children,
  tone = "neutral",
  onClick,
  label,
}: {
  children: ReactNode;
  tone?: string;
  onClick?: () => void;
  label?: string;
}) {
  const className = `br-pill br-pill-${tone}`;
  return onClick ? (
    <button
      type="button"
      className={className}
      onClick={onClick}
      aria-label={label}
    >
      {children}
      <Icon name="chevron" size={12} />
    </button>
  ) : (
    <span className={className}>{children}</span>
  );
}

export function ReviewDialog({
  title,
  description,
  onClose,
  children,
}: {
  title: string;
  description?: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    element?.querySelector<HTMLElement>("input,select,textarea")?.focus();
    return () => element?.close();
  }, []);
  return (
    <dialog
      ref={dialog}
      className="br-dialog"
      aria-label={title}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="br-dialog-inner">
        <header className="br-dialog-header">
          <div>
            <h2>{title}</h2>
            {description && <p>{description}</p>}
          </div>
          <button
            type="button"
            className="br-icon-button"
            aria-label="Close dialog"
            onClick={onClose}
          >
            <Icon name="close" size={18} />
          </button>
        </header>
        {children}
      </div>
    </dialog>
  );
}

export function ReviewField({
  label,
  children,
  hint,
}: {
  label: string;
  children: ReactElement<{ id?: string; "aria-describedby"?: string }>;
  hint?: string;
}) {
  const id = useId();
  return (
    <div className="br-field">
      <label htmlFor={id}>{label}</label>
      {cloneElement(children, { id, "aria-describedby": hint ? `${id}-hint` : undefined })}
      {hint && <small id={`${id}-hint`}>{hint}</small>}
    </div>
  );
}
