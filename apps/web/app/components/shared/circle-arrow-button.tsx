import type { ButtonHTMLAttributes } from "react";
import { Button } from "./button";

type CircleArrowButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  "aria-label": string;
  direction?: "up-right" | "right" | "up";
};

export function CircleArrowButton({ direction = "up-right", ...props }: CircleArrowButtonProps) {
  return (
    <Button variant="circle" {...props}>
      <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
        <path d={direction === "right" ? "M5 12h14m-6-6 6 6-6 6" : direction === "up" ? "M12 19V5m-6 6 6-6 6 6" : "M6 18 18 6M6 6h12v12"} />
      </svg>
    </Button>
  );
}
