import { useId, useRef, useState } from "react";
import { newDetail, type DraftDetail } from "../brief-contracts";

type Builtin = "category" | "priority" | "status";
type Pill = NonNullable<DraftDetail["pills"]>[number];
const colors = ["neutral", "blue", "green", "amber", "purple"] as const;
const statuses = {
  confirmed: "Confirmed",
  unclear: "Unclear",
  missing: "Missing",
  draft: "Draft",
  "in-progress": "In progress",
  ready: "Ready",
};

export function InlinePill({
  detail,
  kind,
  pill,
  onChange,
}: {
  detail: DraftDetail;
  kind?: Builtin;
  pill?: Pill;
  onChange: (detail: DraftDetail) => void;
}) {
  const id = useId();
  const popup = useRef<HTMLDivElement>(null);
  const form = useRef<HTMLFormElement>(null);
  const [position, setPosition] = useState({ left: 16, top: 16 });
  const name =
    kind === "category"
      ? detail.pillLabel || detail.section
      : kind === "priority"
        ? detail.priorityLabel || detail.priority || "Not set"
        : kind === "status"
          ? detail.statusLabel || statuses[detail.status ?? "unclear"]
          : (pill?.label ?? "New pill");
  const tone =
    kind === "category"
      ? (detail.tone ?? "blue")
      : kind === "priority"
        ? detail.priority === "Must-have"
          ? "purple"
          : "blue"
        : kind === "status"
          ? detail.status === "ready" || detail.status === "confirmed"
            ? "green"
            : !detail.status || detail.status === "unclear"
              ? "amber"
              : "neutral"
          : (pill?.tone ?? "neutral");
  const label = `Edit ${kind === "category" ? "category pill" : kind || `pill ${name}`} for ${detail.label}`;

  function apply() {
    if (!form.current?.reportValidity()) return;
    const data = new FormData(form.current);
    const label = String(data.get("label") ?? "").trim();
    const color = String(data.get("tone") ?? tone) as Pill["tone"];
    let next = { ...detail };
    if (kind === "category") next = { ...next, pillLabel: label, tone: color };
    else if (kind === "priority")
      next = {
        ...next,
        priorityLabel: label === name && !detail.priorityLabel ? null : label,
        priority: (data.get("value") || null) as DraftDetail["priority"],
      };
    else if (kind === "status")
      next = {
        ...next,
        statusLabel: label === name && data.get("value") !== (detail.status ?? "unclear") ? null : label === name && !detail.statusLabel ? null : label,
        status: data.get("value") as DraftDetail["status"],
      };
    else {
      const updated = {
        id: pill?.id ?? crypto.randomUUID(),
        label,
        tone: color,
      };
      next.pills = pill
        ? (detail.pills ?? []).map((item) =>
            item.id === pill.id ? updated : item,
          )
        : [...(detail.pills ?? []), updated];
    }
    const parsed = newDetail.safeParse(next);
    if (!parsed.success) return;
    onChange(parsed.data);
    if (!kind && !pill) form.current?.reset();
    popup.current?.hidePopover();
  }

  return (
    <span className="br-pill-control">
      <button
        type="button"
        className={kind || pill ? `br-pill br-pill-${tone}` : "br-add-pill"}
        aria-label={
          kind || pill ? label : `Add custom pill for ${detail.label}`
        }
        popoverTarget={id}
        onClick={(event) => {
          const rect = event.currentTarget.getBoundingClientRect();
          setPosition({
            left: Math.max(8, Math.min(rect.left, window.innerWidth - 268)),
            top: Math.max(
              8,
              Math.min(rect.bottom + 6, window.innerHeight - 330),
            ),
          });
        }}
      >
        {kind || pill ? name : "+ Add pill"}
      </button>
      <div
        ref={popup}
        id={id}
        popover="auto"
        className="br-pill-popover"
        style={position}
      >
        <form
          ref={form}
          key={`${name}-${tone}-${detail.priority}-${detail.status}`}
          onSubmit={(event) => {
            event.preventDefault();
            apply();
          }}
          onKeyDown={(event) => {
            if (
              event.key === "Enter" &&
              event.target instanceof HTMLInputElement
            ) {
              event.preventDefault();
              apply();
            }
          }}
        >
          <label>
            Pill name
            <input
              name="label"
              defaultValue={kind || pill ? name : ""}
              required={!kind}
              maxLength={40}
              placeholder="e.g. Frontend"
            />
          </label>
          {(kind === "priority" || kind === "status") && (
            <label>
              {kind === "priority" ? "Priority value" : "Status value"}
              <select
                name="value"
                aria-label={kind === "priority" ? "Priority value" : "Status value"}
                defaultValue={
                  kind === "priority"
                    ? (detail.priority ?? "")
                    : (detail.status ?? "unclear")
                }
              >
                {kind === "priority" ? (
                  <>
                    <option value="">Not set</option>
                    <option>Must-have</option>
                    <option>Should-have</option>
                    <option>Later</option>
                  </>
                ) : (
                  Object.entries(statuses).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))
                )}
              </select>
            </label>
          )}
          {kind !== "priority" && kind !== "status" && (
            <label>
              Pill color
              <select name="tone" aria-label="Pill color" defaultValue={tone}>
                {colors.map((color) => (
                  <option key={color} value={color}>
                    {color === "neutral" ? "Silver" : color}
                  </option>
                ))}
              </select>
            </label>
          )}
          <div className="br-pill-actions">
            {(kind || pill) && (
              <button
                type="button"
                className="br-remove-pill"
                onClick={() => {
                  if (kind)
                    onChange({
                      ...detail,
                      hiddenPills: [
                        ...new Set([...(detail.hiddenPills ?? []), kind]),
                      ],
                    });
                  else
                    onChange({
                      ...detail,
                      pills: (detail.pills ?? []).filter(
                        (item) => item.id !== pill!.id,
                      ),
                    });
                  popup.current?.hidePopover();
                }}
              >
                Remove pill
              </button>
            )}
            <button type="button" className="br-button" onClick={apply}>
              {kind || pill ? "Apply pill" : "Add pill"}
            </button>
          </div>
        </form>
      </div>
    </span>
  );
}

export function DetailPills({
  detail,
  onChange,
  kind,
}: {
  detail: DraftDetail;
  onChange: (detail: DraftDetail) => void;
  kind?: Builtin;
}) {
  if (kind)
    return detail.hiddenPills?.includes(kind) ? (
      <button
        type="button"
        className="br-add-pill"
        aria-label={`Add ${kind} pill for ${detail.label}`}
        onClick={() =>
          onChange({
            ...detail,
            hiddenPills: detail.hiddenPills?.filter((item) => item !== kind),
          })
        }
      >
        + {kind}
      </button>
    ) : (
      <InlinePill detail={detail} kind={kind} onChange={onChange} />
    );
  return (
    <div className="br-custom-pills">
      {(detail.pills ?? []).map((pill) => (
        <InlinePill
          key={pill.id}
          detail={detail}
          pill={pill}
          onChange={onChange}
        />
      ))}
      {(detail.pills?.length ?? 0) < 20 && (
        <InlinePill detail={detail} onChange={onChange} />
      )}
    </div>
  );
}
