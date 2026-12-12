import { useRef, useState } from "react";

export function InlineText({
  value,
  label,
  placeholder,
  maxLength,
  multiline = false,
  required = false,
  className = "",
  onChange,
}: {
  value: string;
  label: string;
  placeholder: string;
  maxLength: number;
  multiline?: boolean;
  required?: boolean;
  className?: string;
  onChange: (value: string) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(value);
  const cancelled = useRef(false);

  function finish() {
    if (!cancelled.current && (!required || text.trim()))
      onChange(required ? text.trim() : text);
    setEditing(false);
  }

  const props = {
    "aria-label": label,
    className: "br-inline-input",
    value: text,
    maxLength,
    autoFocus: true,
    onChange: (
      event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
    ) => setText(event.target.value),
    onBlur: finish,
    onKeyDown: (event: React.KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        cancelled.current = true;
        setEditing(false);
      } else if (
        event.key === "Enter" &&
        (!multiline || event.ctrlKey || event.metaKey)
      ) {
        event.preventDefault();
        (event.currentTarget as HTMLElement).blur();
      }
    },
  };

  return editing ? (
    multiline ? (
      <textarea {...props} rows={3} />
    ) : (
      <input {...props} />
    )
  ) : (
    <button
      type="button"
      className={className}
      aria-label={label}
      onClick={() => {
        cancelled.current = false;
        setText(value);
        setEditing(true);
      }}
    >
      {value || placeholder}
    </button>
  );
}
