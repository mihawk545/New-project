import { forwardRef } from "react";
import { cn } from "@/lib/utils";

export const Checkbox = forwardRef(({ className, checked, onCheckedChange, ...props }, ref) => (
  <input
    ref={ref}
    type="checkbox"
    checked={!!checked}
    onChange={(event) => onCheckedChange?.(event.target.checked)}
    className={cn("h-4 w-4 rounded border border-input accent-blue-600", className)}
    {...props}
  />
));

Checkbox.displayName = "Checkbox";
