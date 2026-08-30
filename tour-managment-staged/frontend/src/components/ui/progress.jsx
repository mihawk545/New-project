import { cn } from "@/lib/utils";

export function Progress({ value = 0, className, ...props }) {
  const width = Math.max(0, Math.min(100, Number(value) || 0));
  return (
    <div className={cn("relative h-4 w-full overflow-hidden rounded-full bg-secondary", className)} {...props}>
      <div className="h-full bg-blue-600 transition-all" style={{ width: `${width}%` }} />
    </div>
  );
}
