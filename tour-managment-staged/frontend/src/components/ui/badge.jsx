import { forwardRef } from "react";
import { cn } from "@/lib/utils";

export const Badge = forwardRef(({ className, variant = "default", ...props }, ref) => (
  <div
    ref={ref}
    className={cn(
      "inline-flex items-center rounded-md px-2.5 py-0.5 text-xs font-semibold transition-colors",
      variant === "outline" ? "border border-input" : "bg-primary text-primary-foreground",
      className,
    )}
    {...props}
  />
));

Badge.displayName = "Badge";
